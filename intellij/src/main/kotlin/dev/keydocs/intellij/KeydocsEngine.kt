package dev.keydocs.intellij

import com.google.gson.Gson
import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.intellij.codeInsight.daemon.DaemonCodeAnalyzer
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.diagnostic.logger
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.guessProjectDir
import com.intellij.openapi.roots.ProjectRootManager
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.vfs.VirtualFileManager
import com.intellij.openapi.vfs.newvfs.BulkFileListener
import com.intellij.openapi.vfs.newvfs.events.VFileDeleteEvent
import com.intellij.openapi.vfs.newvfs.events.VFileEvent
import com.intellij.ui.jcef.JBCefApp
import com.intellij.ui.jcef.JBCefBrowser
import com.intellij.ui.jcef.JBCefBrowserBase
import com.intellij.ui.jcef.JBCefJSQuery
import com.intellij.util.concurrency.AppExecutorUtil
import java.nio.file.FileVisitResult
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.SimpleFileVisitor
import java.nio.file.attribute.BasicFileAttributes
import java.util.Locale
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

// 코드 검사 결과 (vscode/src/engine.ts의 EngineResult와 같은 모양)
data class Edit(val start: Int = 0, val end: Int = 0, val text: String = "")
data class Fix(val title: String = "", val edits: List<Edit> = emptyList())
data class Finding(
    val start: Int = 0, val end: Int = 0, val severity: String = "info", val code: String = "",
    val message: String = "", val docsUrl: String? = null, val fixes: List<Fix> = emptyList(),
)
data class CheckResult(val versions: List<String> = emptyList(), val findings: List<Finding> = emptyList(), val fixAll: List<Edit> = emptyList())
data class ReadyFile(val path: String = "", val before: String = "", val after: String = "", val count: Int = 0)
data class UpgradeResult(val markdown: String = "", val ready: List<ReadyFile> = emptyList())
data class RuleOff(val path: String = "", val text: String = "")

/**
 * VS Code 확장과 같은 검사 코드(vscode/src/engine.ts)를 화면에 안 보이는 JCEF 브라우저에서 돌려요.
 * 사용자 PC에 Node가 없어도 되고, 규칙을 Kotlin으로 다시 안 만들어도 돼요. 파일 읽기만 여기서.
 */
@Service(Service.Level.PROJECT)
class KeydocsEngine(private val project: Project) : Disposable {
    private val gson = Gson()
    private val ids = AtomicInteger()
    private val waiting = ConcurrentHashMap<Int, CompletableFuture<JsonElement?>>()
    /** 엔진이 준비되면 끝나는 약속. 처음 쓸 때 브라우저를 띄워요 */
    private val browser: CompletableFuture<JBCefBrowserBase> by lazy { start() }

    @Volatile private var disposed = false
    @Volatile private var startedAt = 0L

    fun check(path: String, text: String): CompletableFuture<CheckResult> =
        call("check", path, text).thenApply { gson.fromJson(it, CheckResult::class.java) }

    fun ruleOff(path: String, rule: String): CompletableFuture<RuleOff> =
        call("ruleOff", path, rule).thenApply { gson.fromJson(it, RuleOff::class.java) }

    /** 버전 올리기 계획. scope: 이 폴더 페이지만 */
    fun upgrade(lib: String, to: String, root: String, scope: String?): CompletableFuture<UpgradeResult> =
        call("upgrade", lib, to, root, *listOfNotNull(scope).toTypedArray()).thenApply { gson.fromJson(it, UpgradeResult::class.java) }

    private fun call(method: String, vararg args: Any): CompletableFuture<JsonElement?> {
        val id = ids.incrementAndGet()
        val answer = CompletableFuture<JsonElement?>()
        waiting[id] = answer
        browser.whenComplete { b, error ->
            if (error != null) answer.completeExceptionally(error) else run(b, "keydocsCall($id,${gson.toJson(method)},${gson.toJson(args)})")
        }
        return answer.whenComplete { _, _ -> waiting.remove(id) }
    }

    private fun run(b: JBCefBrowserBase, js: String) {
        if (!disposed) b.cefBrowser.executeJavaScript(js, "$ORIGIN/engine", 0)
    }

    private fun start(): CompletableFuture<JBCefBrowserBase> {
        val ready = CompletableFuture<JBCefBrowserBase>()
        startedAt = System.currentTimeMillis()
        ApplicationManager.getApplication().invokeLater {
            if (disposed || !JBCefApp.isSupported()) {
                ready.completeExceptionally(IllegalStateException("JCEF 미지원"))
                return@invokeLater
            }
            val b = JBCefBrowser.createBuilder().setOffScreenRendering(true).build()
            Disposer.register(this, b)
            val query = JBCefJSQuery.create(b as JBCefBrowserBase)
            Disposer.register(this, query)
            query.addHandler { raw ->
                // 파일 읽기로 브라우저 스레드를 붙잡지 않게
                AppExecutorUtil.getAppExecutorService().execute { handle(b, raw, ready) }
                null
            }
            b.jbCefClient.addRequestHandler(WebviewServer { page(query) }, b.cefBrowser)
            b.loadURL("$ORIGIN/index.html")
            // 화면에 붙이지 않은 브라우저라 직접 만들어 줘야 해요
            b.cefBrowser.createImmediately()
        }
        project.messageBus.connect(this).subscribe(VirtualFileManager.VFS_CHANGES, object : BulkFileListener {
            override fun after(events: List<VFileEvent>) = changed(events)
        })
        return ready
    }

    private fun page(query: JBCefJSQuery): String {
        val lang = if (isKorean()) "ko" else "en"
        return """<!doctype html><meta charset="utf-8"><script>window.keydocsSend = (json) => { ${query.inject("json")} };</script>
<script src="/engine.js"></script><script>keydocsStart(${gson.toJson(roots())}, "$lang")</script>"""
    }

    private fun roots(): List<String> =
        (ProjectRootManager.getInstance(project).contentRoots.map { it.path } + listOfNotNull(project.guessProjectDir()?.path)).distinct()

    private fun handle(b: JBCefBrowserBase, raw: String, ready: CompletableFuture<JBCefBrowserBase>) {
        if (disposed) return
        val msg = JsonParser.parseString(raw).asJsonObject
        when (msg.get("op").asString) {
            "ready" -> {
                LOG.info("keydocs: 검사 엔진 준비 ${System.currentTimeMillis() - startedAt}ms")
                ready.complete(b)
            }
            "files" -> {
                val asks = msg.getAsJsonArray("asks").map { it.asJsonObject }
                val answers = asks.parallelStream().map { listOf(it.get("id").asInt, answer(it.get("op").asString, it.get("path").asString)) }.toList()
                run(b, "keydocsReply(${gson.toJson(answers)})")
            }
            "done" -> waiting[msg.get("id").asInt]?.complete(msg.get("value"))
            "failed" -> waiting[msg.get("id").asInt]?.completeExceptionally(IllegalStateException(msg.get("error").asString))
        }
    }

    private fun answer(op: String, path: String): Any? = when (op) {
        "read" -> readText(path)
        "dir" -> readDir(path)
        "list" -> listFiles(path, INDEXED)
        "listAll" -> listFiles(path, CHECKED)
        else -> null
    }

    private fun changed(events: List<VFileEvent>) {
        val calls = events.filter { WATCHED.containsMatchIn(it.path) }.map { call("changed", it.path, it !is VFileDeleteEvent) }
        if (calls.isEmpty()) return
        CompletableFuture.allOf(*calls.toTypedArray()).whenComplete { _, _ ->
            if (calls.any { !it.isCompletedExceptionally && it.join()?.asBoolean == true }) recheck()
        }
    }

    /** 열린 파일들을 다시 검사 */
    fun recheck() = ApplicationManager.getApplication().invokeLater({ DaemonCodeAnalyzer.getInstance(project).restart("keydocs") }, project.disposed)

    override fun dispose() {
        disposed = true
        waiting.values.forEach { it.cancel(false) }
    }

    companion object {
        private val LOG = logger<KeydocsEngine>()
        private val WATCHED = Regex("""\.(?:html?|jsp|php|js)$|/(?:package\.json|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|keydocs\.json)$""", RegexOption.IGNORE_CASE)
        private val INDEXED = Regex("""\.(?:html?|jsp|php|js)$""", RegexOption.IGNORE_CASE)
        // vscode/src/check.ts의 EXT와 같게
        private val CHECKED = Regex("""\.(?:[cm]?[jt]s|[jt]sx|scss|css|html?|vue|svelte|jsp|php)$""", RegexOption.IGNORE_CASE)
        // vscode/src/baseline.ts의 SKIP_DIRS · MAX_FILES와 같게
        private val SKIP_DIRS = setOf("node_modules", "dist", "build", "out", "coverage", "vendor", "target", "fixtures", "__fixtures__")
        private const val MAX_FILES = 30_000
        private const val MAX_BYTES = 4_000_000L

        fun of(project: Project): KeydocsEngine = project.service()

        fun isKorean() = Locale.getDefault().language == "ko"

        /** 지금 언어 쪽 글자 */
        fun tr(ko: String, en: String) = if (isKorean()) ko else en

        private fun readText(path: String): String? = try {
            val p = Path.of(path)
            if (Files.isRegularFile(p) && Files.size(p) <= MAX_BYTES) String(Files.readAllBytes(p), Charsets.UTF_8) else null
        } catch (_: Exception) {
            null
        }

        private fun readDir(path: String): List<List<Any>>? = try {
            Files.list(Path.of(path)).use { s -> s.map { listOf<Any>(it.fileName.toString(), Files.isDirectory(it)) }.toList() }
        } catch (_: Exception) {
            null
        }

        private fun listFiles(root: String, wanted: Regex): List<String> {
            val out = mutableListOf<String>()
            try {
                val top = Path.of(root)
                Files.walkFileTree(top, object : SimpleFileVisitor<Path>() {
                    override fun preVisitDirectory(dir: Path, attrs: BasicFileAttributes): FileVisitResult {
                        val name = dir.fileName?.toString().orEmpty()
                        return if (dir != top && (name in SKIP_DIRS || name.startsWith("."))) FileVisitResult.SKIP_SUBTREE else FileVisitResult.CONTINUE
                    }

                    override fun visitFile(file: Path, attrs: BasicFileAttributes): FileVisitResult {
                        if (wanted.containsMatchIn(file.fileName.toString())) out += file.toString().replace('\\', '/')
                        return if (out.size >= MAX_FILES) FileVisitResult.TERMINATE else FileVisitResult.CONTINUE
                    }

                    override fun visitFileFailed(file: Path, e: java.io.IOException) = FileVisitResult.CONTINUE
                })
            } catch (e: Exception) {
                LOG.warn("keydocs: 파일 목록을 다 못 읽음", e)
            }
            return out
        }
    }
}
