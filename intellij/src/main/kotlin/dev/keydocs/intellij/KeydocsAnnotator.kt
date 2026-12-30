package dev.keydocs.intellij

import com.intellij.codeInsight.intention.IntentionAction
import com.intellij.codeInsight.intention.preview.IntentionPreviewInfo
import com.intellij.ide.util.PropertiesComponent
import com.intellij.lang.annotation.AnnotationHolder
import com.intellij.lang.annotation.ExternalAnnotator
import com.intellij.lang.annotation.HighlightSeverity
import com.intellij.notification.NotificationGroupManager
import com.intellij.notification.NotificationType
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.CommonDataKeys
import com.intellij.openapi.actionSystem.ToggleAction
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.diagnostic.logger
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.markup.EffectType
import com.intellij.openapi.editor.markup.TextAttributes
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.progress.ProcessCanceledException
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.project.DumbAware
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager
import com.intellij.openapi.util.TextRange
import com.intellij.openapi.util.text.StringUtil
import com.intellij.openapi.vfs.VfsUtil
import com.intellij.psi.PsiFile
import com.intellij.ui.JBColor
import dev.keydocs.intellij.KeydocsEngine.Companion.tr
import java.awt.Color
import java.awt.Font
import java.nio.file.Path
import java.util.concurrent.ExecutionException
import java.util.concurrent.TimeUnit
import java.util.concurrent.TimeoutException

/** 코드 검사 켜기 · 끄기 (IDE 전체 설정) */
object LintSetting {
    private const val KEY = "keydocs.lint"
    var on: Boolean
        get() = PropertiesComponent.getInstance().getBoolean(KEY, true)
        set(value) = PropertiesComponent.getInstance().setValue(KEY, value, true)
}

private val EXTENSIONS = setOf("js", "mjs", "cjs", "ts", "mts", "cts", "jsx", "tsx", "scss", "css", "html", "htm", "vue", "svelte", "jsp", "php")

private fun canCheck(file: PsiFile) = file.virtualFile?.let { it.isInLocalFileSystem && it.extension?.lowercase() in EXTENSIONS } == true

/** 편집기 밑줄 · Alt+Enter 수정. 계산은 엔진이 백그라운드에서 */
class KeydocsAnnotator : ExternalAnnotator<KeydocsAnnotator.Input, KeydocsAnnotator.Output>(), DumbAware {
    class Input(val project: Project, val path: String, val text: String, val stamp: Long)
    class Output(val result: CheckResult, val stamp: Long)

    override fun collectInformation(file: PsiFile, editor: Editor, hasErrors: Boolean): Input? = collectInformation(file)

    override fun collectInformation(file: PsiFile): Input? {
        val views = file.viewProvider
        // JSP · HTML은 언어마다 한 번씩 불려서 바탕 언어일 때만
        if (!LintSetting.on || !canCheck(file) || views.getPsi(views.baseLanguage) != file) return null
        val doc = views.document ?: return null
        return Input(file.project, file.virtualFile.path, doc.text, doc.modificationStamp)
    }

    override fun doAnnotate(input: Input?): Output? {
        if (input == null) return null
        val job = KeydocsEngine.of(input.project).check(input.path, input.text)
        // 큰 프로젝트를 처음 훑을 때는 몇 초 걸려요. 그사이 글자가 바뀌면 checkCanceled가 멈춰 줌
        repeat(MAX_WAIT_MS / STEP_MS) {
            ProgressManager.checkCanceled()
            try {
                val result = job.get(STEP_MS.toLong(), TimeUnit.MILLISECONDS)
                Versions.put(input.project, input.path, result.versions)
                return Output(result, input.stamp)
            } catch (_: TimeoutException) {
                // 계속 기다리기
            } catch (e: ProcessCanceledException) {
                throw e
            } catch (e: ExecutionException) {
                LOG.warn("keydocs: 검사 실패 ${e.cause?.message}")
                return null
            }
        }
        return null
    }

    override fun apply(file: PsiFile, output: Output?, holder: AnnotationHolder) {
        val doc = file.viewProvider.document ?: return
        if (output == null || doc.modificationStamp != output.stamp) return
        for (f in output.result.findings) {
            if (f.end > doc.textLength || f.start >= f.end) continue
            val severity = if (f.severity == "warning") HighlightSeverity.WARNING else HighlightSeverity.WEAK_WARNING
            val link = f.docsUrl?.let { """ <a href="${StringUtil.escapeXmlEntities(it)}">${tr("공식 문서", "Docs")}</a>""" }.orEmpty()
            var note = holder.newAnnotation(severity, "keydocs: ${f.message}")
                .range(TextRange(f.start, f.end))
                .enforcedTextAttributes(if (f.severity == "warning") WARNING else INFO)
                .tooltip("<html>${StringUtil.escapeXmlEntities(f.message)} <code>${f.code}</code>$link</html>")
            for (fix in f.fixes) note = note.withFix(EditFix(fix.title, fix.edits, output.stamp))
            note.withFix(RuleOffFix(f.code)).create()
        }
    }

    companion object {
        private val LOG = logger<KeydocsAnnotator>()
        // 물결 밑줄은 가늘어서 잘 안 보여요. VS Code 확장과 같은 노랑(고장) · 파랑(옛 문법) 배경
        private val WARNING = mark(JBColor(0xFFE8A3, 0x57481A), JBColor(0xC28A00, 0xE0B040))
        private val INFO = mark(JBColor(0xD3E4FF, 0x24405F), JBColor(0x0066FF, 0x5B9DFF))
        private fun mark(back: Color, line: Color) = TextAttributes(null, back, line, EffectType.WAVE_UNDERSCORE, Font.PLAIN)
        private const val STEP_MS = 50
        private const val MAX_WAIT_MS = 60_000
    }
}

internal fun applyEdits(project: Project, doc: Document, edits: List<Edit>) {
    if (edits.isEmpty() || !FileDocumentManager.getInstance().requestWriting(doc, project)) return
    // 뒤에서부터 바꿔야 앞 자리가 안 밀려요
    WriteCommandAction.runWriteCommandAction(project, "keydocs", null, {
        edits.sortedByDescending { it.start }.forEach { doc.replaceString(it.start, it.end, it.text) }
    })
}

private abstract class KeydocsFix(private val title: String) : IntentionAction {
    override fun getText() = "keydocs: $title"
    override fun getFamilyName() = "keydocs"
    override fun startInWriteAction() = false
    override fun generatePreview(project: Project, editor: Editor, file: PsiFile): IntentionPreviewInfo = IntentionPreviewInfo.EMPTY
}

/** 검사한 뒤 글자가 바뀌었으면 자리가 틀려서 안 보여 줌 (곧 다시 검사돼요) */
private class EditFix(title: String, private val edits: List<Edit>, private val stamp: Long) : KeydocsFix(title) {
    override fun isAvailable(project: Project, editor: Editor?, file: PsiFile?) = editor?.document?.modificationStamp == stamp
    override fun invoke(project: Project, editor: Editor?, file: PsiFile?) {
        if (editor != null && isAvailable(project, editor, file)) applyEdits(project, editor.document, edits)
    }
}

private class RuleOffFix(private val rule: String) : KeydocsFix(tr("이 프로젝트에서 규칙 끄기 ($rule)", "Turn off $rule in this project")) {
    override fun isAvailable(project: Project, editor: Editor?, file: PsiFile?) = true
    override fun invoke(project: Project, editor: Editor?, file: PsiFile?) {
        val path = file?.originalFile?.virtualFile?.path ?: return
        KeydocsEngine.of(project).ruleOff(path, rule).whenComplete { off, error ->
            ApplicationManager.getApplication().invokeLater({
                if (error != null) notify(project, tr("keydocs.json을 고칠 수 없음. JSON 형식 확인 필요", "Could not update keydocs.json. Check that it is valid JSON"))
                else WriteCommandAction.runWriteCommandAction(project, "keydocs", null, {
                    val dir = VfsUtil.createDirectoryIfMissing(Path.of(off.path).parent.toString().replace('\\', '/'))
                    val target = dir?.findOrCreateChildData(this, "keydocs.json")
                    if (target != null) VfsUtil.saveText(target, off.text)
                })
            }, project.disposed)
        }
    }
}

internal fun notify(project: Project, text: String) =
    NotificationGroupManager.getInstance().getNotificationGroup("keydocs.keyTips").createNotification("keydocs", text, NotificationType.INFORMATION).notify(project)

/** 도구 메뉴 · Find Action "이 파일에서 모두 고치기" */
class FixAllAction : AnAction(), DumbAware {
    override fun getActionUpdateThread() = ActionUpdateThread.BGT

    override fun update(e: AnActionEvent) {
        val file = e.getData(CommonDataKeys.PSI_FILE)
        e.presentation.text = tr("keydocs: 이 파일에서 모두 고치기", "keydocs: Fix All in This File")
        e.presentation.isEnabled = e.getData(CommonDataKeys.EDITOR) != null && file != null && canCheck(file)
    }

    override fun actionPerformed(e: AnActionEvent) {
        val project = e.project ?: return
        val doc = e.getData(CommonDataKeys.EDITOR)?.document ?: return
        val path = e.getData(CommonDataKeys.PSI_FILE)?.virtualFile?.path ?: return
        val stamp = doc.modificationStamp
        KeydocsEngine.of(project).check(path, doc.text).thenAccept { result ->
            ApplicationManager.getApplication().invokeLater({
                if (doc.modificationStamp != stamp) return@invokeLater
                if (result.fixAll.isEmpty()) notify(project, tr("자동으로 고칠 문제 없음", "Nothing to fix automatically"))
                else applyEdits(project, doc, result.fixAll)
            }, project.disposed)
        }
    }
}

class ToggleLintAction : ToggleAction(), DumbAware {
    override fun getActionUpdateThread() = ActionUpdateThread.BGT
    override fun update(e: AnActionEvent) {
        super.update(e)
        e.presentation.text = tr("keydocs: 코드 검사", "keydocs: Code Check")
    }
    override fun isSelected(e: AnActionEvent) = LintSetting.on
    override fun setSelected(e: AnActionEvent, state: Boolean) {
        LintSetting.on = state
        ProjectManager.getInstance().openProjects.forEach { KeydocsEngine.of(it).recheck() }
    }
}
