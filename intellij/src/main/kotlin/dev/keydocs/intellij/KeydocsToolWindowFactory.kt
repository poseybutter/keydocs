package dev.keydocs.intellij

import com.intellij.openapi.project.DumbAware
import com.intellij.openapi.project.Project
import com.intellij.openapi.wm.ToolWindow
import com.intellij.openapi.wm.ToolWindowFactory
import com.intellij.ui.components.JBLabel
import com.intellij.ui.content.ContentFactory
import com.intellij.ui.jcef.JBCefApp
import javax.swing.SwingConstants

// 오른쪽 툴 창 "keydocs". 인덱싱 중에도 쓸 수 있게 DumbAware
class KeydocsToolWindowFactory : ToolWindowFactory, DumbAware {
    override fun createToolWindowContent(project: Project, toolWindow: ToolWindow) {
        val component = if (JBCefApp.isSupported()) {
            KeydocsPanel(project, toolWindow.disposable).component
        } else {
            // JCEF가 꺼진 IDE(일부 원격 · 경량 환경)
            JBLabel("JCEF 미지원 IDE. keydocs 화면 표시 불가", SwingConstants.CENTER)
        }
        val content = ContentFactory.getInstance().createContent(component, null, false)
        toolWindow.contentManager.addContent(content)
    }
}
