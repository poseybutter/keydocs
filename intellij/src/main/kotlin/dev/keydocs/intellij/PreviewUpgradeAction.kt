package dev.keydocs.intellij

import com.intellij.notification.NotificationAction
import com.intellij.notification.NotificationGroupManager
import com.intellij.notification.NotificationType
import com.intellij.openapi.actionSystem.ActionPlaces
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.CommonDataKeys
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.progress.ProgressIndicator
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.progress.Task
import com.intellij.openapi.project.DumbAware
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.guessProjectDir
import com.intellij.openapi.ui.DialogWrapper
import com.intellij.openapi.ui.ValidationInfo
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.vfs.ReadonlyStatusHandler
import com.intellij.testFramework.LightVirtualFile
import com.intellij.ui.components.JBTextField
import com.intellij.ui.dsl.builder.panel
import com.intellij.openapi.ui.ComboBox
import dev.keydocs.intellij.KeydocsEngine.Companion.tr
import java.util.concurrent.TimeUnit
import java.util.concurrent.TimeoutException
import javax.swing.JComponent

/**
 * 버전 올리기 미리 보기 (vscode/src/upgradeCommand.ts의 IntelliJ판): 도구 메뉴 · 프로젝트 창의 폴더 우클릭(그 폴더 페이지만).
 * 계획은 마크다운 탭으로, 1단계 수정은 알림의 단추를 눌렀을 때만
 */
class PreviewUpgradeAction : AnAction(), DumbAware {
    override fun getActionUpdateThread() = ActionUpdateThread.BGT

    override fun update(e: AnActionEvent) {
        e.presentation.text = tr("keydocs: 버전 올리기 미리 보기...", "keydocs: Preview Upgrade...")
        val inTree = e.place == ActionPlaces.PROJECT_VIEW_POPUP
        e.presentation.isEnabledAndVisible = e.project != null && (!inTree || e.getData(CommonDataKeys.VIRTUAL_FILE)?.isDirectory == true)
    }

    override fun actionPerformed(e: AnActionEvent) {
        val project = e.project ?: return
        val root = project.guessProjectDir()?.path ?: return
        val folder = e.getData(CommonDataKeys.VIRTUAL_FILE)?.takeIf { e.place == ActionPlaces.PROJECT_VIEW_POPUP && it.isDirectory && it.path != root && it.path.startsWith("$root/") }
        val dialog = UpgradeDialog(project, folder?.path?.removePrefix("$root/"))
        if (!dialog.showAndGet()) return
        previewUpgrade(project, root, dialog.lib, dialog.version, folder?.path)
    }
}

internal fun previewUpgrade(project: Project, root: String, lib: String, version: String, scope: String?) {
    // 엔진은 디스크의 글자를 읽어서, 편집 중인 것부터 저장
    FileDocumentManager.getInstance().saveAllDocuments()
    object : Task.Backgroundable(project, tr("keydocs: 버전 올리기 계획 만드는 중", "keydocs: planning the upgrade"), true) {
        private var result: UpgradeResult? = null

        override fun run(indicator: ProgressIndicator) {
            indicator.isIndeterminate = true
            val job = KeydocsEngine.of(project).upgrade(lib, version, root, scope)
            while (result == null) {
                ProgressManager.checkCanceled()
                try {
                    result = job.get(100, TimeUnit.MILLISECONDS)
                } catch (_: TimeoutException) {
                    // 계속 기다리기
                }
            }
        }

        override fun onSuccess() {
            val plan = result ?: return
            val file = LightVirtualFile("keydocs-upgrade-$lib-$version.md", plan.markdown)
            FileEditorManager.getInstance(project).openFile(file, true)
            if (plan.ready.isNotEmpty()) offerFix(project, plan.ready)
        }

        override fun onThrowable(error: Throwable) = notify(project, tr("계획을 만들지 못함: ${error.cause?.message ?: error.message}", "Could not plan the upgrade: ${error.cause?.message ?: error.message}"))
    }.queue()
}

private fun offerFix(project: Project, ready: List<ReadyFile>) {
    val count = ready.sumOf { it.count }
    NotificationGroupManager.getInstance().getNotificationGroup("keydocs.keyTips").createNotification(
        "keydocs",
        tr("1단계 ${count}곳(파일 ${ready.size}개)은 지금 버전에서도 되는 코드로 자동 수정 가능", "$count step 1 changes in ${ready.size} file(s) can be fixed now. The new code also works on your current version"),
        NotificationType.INFORMATION,
    ).addAction(NotificationAction.createSimpleExpiring(tr("${count}곳 먼저 고치기", "Fix $count now")) { applyReady(project, ready) }).notify(project)
}

/** 1단계 수정. 한 번에 실행 취소할 수 있게 명령 하나로 */
internal fun applyReady(project: Project, ready: List<ReadyFile>) {
    val targets = ready.mapNotNull { r ->
        val file = LocalFileSystem.getInstance().refreshAndFindFileByPath(r.path) ?: return@mapNotNull null
        val doc = FileDocumentManager.getInstance().getDocument(file) ?: return@mapNotNull null
        // 계획을 보는 사이 바뀐 파일은 건너뛰기
        if (doc.text == r.before) Triple(file, doc, r.after) else null
    }
    if (targets.isEmpty() || ReadonlyStatusHandler.getInstance(project).ensureFilesWritable(targets.map { it.first }).hasReadonlyFiles()) return
    WriteCommandAction.runWriteCommandAction(project, tr("keydocs: 버전 올리기 1단계", "keydocs: Upgrade Step 1"), null, {
        targets.forEach { (_, doc, after) -> doc.setText(after) }
    })
    notify(project, tr("파일 ${targets.size}개 수정. 지금 버전에서 확인 후 먼저 배포", "Changed ${targets.size} file(s). Test them on your current version and ship them first"))
}

private class UpgradeDialog(project: Project, private val folder: String?) : DialogWrapper(project) {
    // 이름 → 처음 적혀 있는 버전 (데이터 기준 버전)
    private val libs = linkedMapOf("jQuery" to "3.7.1", "React" to "19", "Swiper" to "14", "GSAP" to "3.15", "Sass" to "2", "Lenis" to "1", "Tailwind" to "4")
    private val libBox = ComboBox(libs.keys.toTypedArray())
    private val versionField = JBTextField(libs.values.first(), 12)

    val lib get() = (libBox.selectedItem as String).lowercase()
    val version get() = versionField.text.trim()

    init {
        title = tr("버전 올리기 미리 보기", "Preview Upgrade")
        setOKButtonText(tr("미리 보기", "Preview"))
        libBox.addActionListener { versionField.text = libs[libBox.selectedItem] }
        init()
    }

    override fun createCenterPanel(): JComponent = panel {
        row(tr("라이브러리:", "Library:")) { cell(libBox) }
        row(tr("올릴 버전:", "New version:")) { cell(versionField) }
        if (folder != null) row { comment(tr("$folder 폴더의 페이지만", "Only pages in $folder")) }
        row { comment(tr("미리 보기만으로는 코드가 바뀌지 않음", "The preview does not change your code")) }
    }

    override fun getPreferredFocusedComponent() = libBox

    override fun doValidate(): ValidationInfo? =
        if (Regex("""\d+(\.\d+){0,2}""").matches(version)) null else ValidationInfo(tr("숫자로 된 버전 (예: 3.7.1)", "Enter a version number (e.g. 3.7.1)"), versionField)
}
