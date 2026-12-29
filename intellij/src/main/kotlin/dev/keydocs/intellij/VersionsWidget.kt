package dev.keydocs.intellij

import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.fileEditor.FileEditorManagerEvent
import com.intellij.openapi.fileEditor.FileEditorManagerListener
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Key
import com.intellij.openapi.wm.StatusBar
import com.intellij.openapi.wm.StatusBarWidget
import com.intellij.openapi.wm.StatusBarWidgetFactory
import com.intellij.openapi.wm.WindowManager
import dev.keydocs.intellij.KeydocsEngine.Companion.tr
import java.awt.Component
import java.util.concurrent.ConcurrentHashMap

private const val ID = "keydocs.versions"

/** 파일마다 마지막 검사에 쓴 버전 */
object Versions {
    private val KEY = Key.create<ConcurrentHashMap<String, List<String>>>("keydocs.versions")
    private fun map(project: Project) = project.getUserData(KEY) ?: ConcurrentHashMap<String, List<String>>().also { project.putUserData(KEY, it) }

    fun of(project: Project, path: String) = map(project)[path].orEmpty()

    fun put(project: Project, path: String, versions: List<String>) {
        if (map(project).put(path, versions) == versions) return
        ApplicationManager.getApplication().invokeLater({ WindowManager.getInstance().getStatusBar(project)?.updateWidget(ID) }, project.disposed)
    }
}

/** 상태 표시줄: 지금 파일이 쓰는 라이브러리와 검사 기준 버전 */
class VersionsWidgetFactory : StatusBarWidgetFactory {
    override fun getId() = ID
    override fun getDisplayName() = tr("keydocs: 라이브러리 버전", "keydocs: Library Versions")
    override fun createWidget(project: Project): StatusBarWidget = VersionsWidget(project)
}

private class VersionsWidget(private val project: Project) : StatusBarWidget, StatusBarWidget.TextPresentation {
    private var bar: StatusBar? = null

    override fun ID() = ID
    override fun getPresentation() = this
    override fun getAlignment() = Component.CENTER_ALIGNMENT
    override fun getTooltipText() = tr("keydocs가 이 파일을 검사할 때 기준으로 삼는 버전", "Versions keydocs checks this file against")
    override fun getText(): String {
        val path = FileEditorManager.getInstance(project).selectedFiles.firstOrNull()?.path ?: return ""
        return Versions.of(project, path).joinToString(" · ")
    }

    override fun install(statusBar: StatusBar) {
        bar = statusBar
        project.messageBus.connect(this).subscribe(FileEditorManagerListener.FILE_EDITOR_MANAGER, object : FileEditorManagerListener {
            override fun selectionChanged(event: FileEditorManagerEvent) {
                bar?.updateWidget(ID)
            }
        })
    }

    override fun dispose() {
        bar = null
    }
}
