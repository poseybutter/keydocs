package dev.keydocs.intellij

import com.intellij.openapi.project.DumbAware
import com.intellij.openapi.project.Project
import com.intellij.openapi.wm.ToolWindow
import com.intellij.openapi.wm.ToolWindowFactory
import com.intellij.ui.components.JBLabel
import com.intellij.ui.content.ContentFactory
import com.intellij.ui.jcef.JBCefApp
import dev.keydocs.intellij.KeydocsEngine.Companion.tr
import javax.swing.SwingConstants

class KeydocsToolWindowFactory : ToolWindowFactory, DumbAware {
    override fun createToolWindowContent(project: Project, toolWindow: ToolWindow) {
        val component = if (JBCefApp.isSupported()) {
            KeydocsPanel(project, toolWindow.disposable).component
        } else {
            JBLabel(tr("이 IDE는 JCEF를 지원하지 않아 keydocs 화면을 표시할 수 없습니다", "keydocs needs JCEF, which this IDE does not support"), SwingConstants.CENTER)
        }
        val content = ContentFactory.getInstance().createContent(component, null, false)
        toolWindow.contentManager.addContent(content)
    }
}
