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

// 메시지 형식은 vscode/src/sidebar.ts와 동일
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
        ApplicationManager.getApplication().messageBus.connect(parent).subscribe(
            KeymapManagerListener.TOPIC,
            object : KeymapManagerListener {
                override fun activeKeymapChanged(keymap: Keymap?) = pushContextSoon()
            },
        )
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

    // 늦게 끝난 이전 계산의 덮어쓰기 방지
    @Volatile private var pushSeq = 0

    /** EDT에서는 편집기 · 키맵만 읽기, 파일 탐색은 백그라운드 */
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

    /** 사용자 복사본은 원본 키맵으로 판단. Eclipse 등도 부모가 기본 키맵이라 끝까지 올라가면 안 됨 */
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

    private fun defaults() = JsonObject().apply { addProperty("keydocs:tool", "intellij") }
}
