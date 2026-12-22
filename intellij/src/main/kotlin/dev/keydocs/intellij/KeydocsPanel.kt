package dev.keydocs.intellij

import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.intellij.ide.ui.LafManagerListener
import com.intellij.ide.util.PropertiesComponent
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.runReadAction
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.fileEditor.FileEditorManagerEvent
import com.intellij.openapi.fileEditor.FileEditorManagerListener
import com.intellij.openapi.keymap.Keymap
import com.intellij.openapi.keymap.KeymapManager
import com.intellij.openapi.keymap.KeymapManagerListener
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.util.SystemInfo
import com.intellij.openapi.wm.IdeFocusManager
import com.intellij.ui.jcef.JBCefBrowser
import com.intellij.ui.jcef.JBCefBrowserBase
import com.intellij.ui.jcef.JBCefJSQuery
import com.intellij.util.Alarm
import javax.swing.JComponent

// 툴 창 하나 = JCEF 브라우저 하나. 메시지는 VS Code 확장(vscode/src/sidebar.ts)과 같은 약속
// 사이드바 → 여기: ready · save · insert · focusEditor / 여기 → 사이드바: context · inserted
class KeydocsPanel(private val project: Project, parent: Disposable) {
    private val browser = JBCefBrowser.createBuilder().build()
    private val query = JBCefJSQuery.create(browser as JBCefBrowserBase)
    private val alarm = Alarm(Alarm.ThreadToUse.SWING_THREAD, parent)
    private val gson = Gson()

    val component: JComponent get() = browser.component

    init {
        Disposer.register(parent, browser)
        Disposer.register(parent, query)

        query.addHandler { raw ->
            ApplicationManager.getApplication().invokeLater { handle(raw) }
            null
        }
        browser.jbCefClient.addRequestHandler(WebviewServer { html() }, browser.cefBrowser)

        project.messageBus.connect(parent).subscribe(
            FileEditorManagerListener.FILE_EDITOR_MANAGER,
            object : FileEditorManagerListener {
                override fun selectionChanged(event: FileEditorManagerEvent) = pushContextSoon()
            },
        )
        // 키맵을 바꾸면 단축키 표시도 바로
        ApplicationManager.getApplication().messageBus.connect(parent).subscribe(
            KeymapManagerListener.TOPIC,
            object : KeymapManagerListener {
                override fun activeKeymapChanged(keymap: Keymap?) = pushContextSoon()
            },
        )
        // 테마를 바꾸면 색 변수를 새로 넣어서 다시 그려요 (저장값은 그대로)
        ApplicationManager.getApplication().messageBus.connect(parent)
            .subscribe(LafManagerListener.TOPIC, LafManagerListener { browser.cefBrowser.reload() })

        browser.loadURL("$ORIGIN/index.html")
    }

    private fun html(): String {
        val raw = javaClass.getResourceAsStream("/webview/index.html")?.use { String(it.readBytes(), Charsets.UTF_8) }
            ?: return "<p>webview 없음. npm run build:webview -w vscode 후 다시 빌드</p>"
        return WebviewHtml.build(raw, State.all().toString(), query.inject("msg"))
    }

    private fun handle(raw: String) {
        val msg = try {
            JsonParser.parseString(raw).asJsonObject
        } catch (_: Exception) {
            return
        }
        when (msg.get("type")?.asString) {
            "ready" -> pushContext()
            "save" -> State.put(msg.get("key").asString, msg.get("value"))
            "insert" -> post(JsonObject().apply {
                addProperty("type", "inserted")
                addProperty("ok", insert(msg.get("text")?.asString.orEmpty()))
            })
            "focusEditor" -> focusEditor()
        }
    }

    /** 지금 편집기 커서(여러 개면 전부)에 넣기. 선택 영역은 바꿔치기 */
    private fun insert(text: String): Boolean {
        val editor = FileEditorManager.getInstance(project).selectedTextEditor ?: return false
        if (text.isEmpty() || !FileDocumentManager.getInstance().requestWriting(editor.document, project)) return false
        WriteCommandAction.runWriteCommandAction(project, "keydocs 넣기", null, {
            editor.caretModel.runForEachCaret { caret ->
                val start = if (caret.hasSelection()) caret.selectionStart else caret.offset
                val end = if (caret.hasSelection()) caret.selectionEnd else caret.offset
                editor.document.replaceString(start, end, text)
                caret.removeSelection()
                caret.moveToOffset(start + text.length)
            }
        })
        focusEditor()
        return true
    }

    private fun focusEditor() {
        val editor = FileEditorManager.getInstance(project).selectedTextEditor ?: return
        IdeFocusManager.getInstance(project).requestFocus(editor.contentComponent, true)
    }

    private fun pushContextSoon() {
        alarm.cancelAllRequests()
        alarm.addRequest({ pushContext() }, 150)
    }

    // 늦게 끝난 옛 계산이 새 상황을 덮지 않게
    @Volatile private var pushSeq = 0

    /** 화면 스레드(EDT)에서는 편집기 · 키맵만 읽고, 파일 훑기 · node_modules 찾기는 백그라운드에서 */
    private fun pushContext() {
        val editor = FileEditorManager.getInstance(project).selectedTextEditor
        val file = editor?.virtualFile
        val text = editor?.document?.immutableCharSequence
        val (kind, name) = keymapKind()
        val seq = ++pushSeq
        ApplicationManager.getApplication().executeOnPooledThread {
            val cats = if (file != null && text != null) EditorContext.categories(file, text) else emptyList()
            val versions = if (file != null) runReadAction { EditorContext.versions(file) } else emptyMap()
            if (seq != pushSeq) return@executeOnPooledThread
            val ctx = JsonObject().apply {
                addProperty("hasEditor", editor != null)
                addProperty("os", if (SystemInfo.isMac) "mac" else "win")
                addProperty("tool", "intellij")
                addProperty("keymap", kind)
                addProperty("keymapName", name)
                add("scopeIds", gson.toJsonTree(emptyList<String>()))
                add("cats", gson.toJsonTree(cats))
                add("versions", gson.toJsonTree(versions))
            }
            post(JsonObject().apply {
                addProperty("type", "context")
                add("ctx", ctx)
            })
        }
    }

    /**
     * 지금 키맵 → 데이터 기준 (VS Code 키맵 / 기본 키맵 / 그 밖). 사용자가 복사해서 고친 키맵은 원본까지 올라가서 판단.
     * 깔려 있는 키맵(Eclipse 등)도 부모가 기본 키맵이라 부모를 끝까지 따라가면 안 돼요
     */
    private fun keymapKind(): Pair<String, String> {
        val active = KeymapManager.getInstance().activeKeymap
        var k: Keymap? = active
        while (k != null && k.canModify()) k = k.parent
        val kind = when (k?.name) {
            "VSCode", "VSCode OSX" -> "vscode"
            "\$default", "Mac OS X 10.5+" -> "default"
            else -> "other"
        }
        return kind to active.presentableName
    }

    private fun post(msg: JsonObject) {
        browser.cefBrowser.executeJavaScript("window.postMessage($msg, '*');", browser.cefBrowser.url, 0)
    }
}

/** 저장값 (즐겨찾기 · 단축키 OS …): IDE 전체 설정에 JSON 한 덩어리. VS Code globalState 자리 */
object State {
    private const val KEY = "keydocs.state"

    fun all(): JsonObject {
        val raw = PropertiesComponent.getInstance().getValue(KEY) ?: return defaults()
        return try {
            JsonParser.parseString(raw).asJsonObject
        } catch (_: Exception) {
            defaults()
        }
    }

    fun put(key: String, value: com.google.gson.JsonElement?) {
        val all = all()
        all.add(key, value)
        PropertiesComponent.getInstance().setValue(KEY, all.toString())
    }

    // 에디터 기준 IntelliJ (회사 VS Code 키맵)
    private fun defaults() = JsonObject().apply { addProperty("keydocs:tool", "intellij") }
}
