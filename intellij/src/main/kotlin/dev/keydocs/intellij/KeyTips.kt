package dev.keydocs.intellij

import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.intellij.ide.util.PropertiesComponent
import com.intellij.notification.NotificationAction
import com.intellij.notification.NotificationGroupManager
import com.intellij.notification.NotificationType
import com.intellij.openapi.actionSystem.ActionManager
import com.intellij.openapi.actionSystem.ActionPlaces
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.KeyboardShortcut
import com.intellij.openapi.actionSystem.ex.AnActionListener
import com.intellij.openapi.keymap.KeymapManager
import com.intellij.openapi.keymap.KeymapUtil
import com.intellij.openapi.project.DumbAwareToggleAction
import java.awt.event.MouseEvent
import java.time.LocalDate

// 마우스 · Find Action으로 실행한 기능의 단축키 알림. 키는 IDE의 현재 키맵 기준
class KeyTipListener : AnActionListener {
    override fun beforeActionPerformed(action: AnAction, event: AnActionEvent) {
        if (!KeyTipSettings.enabled) return
        val project = event.project ?: return
        // Find Action은 Enter로 실행해도 알림 대상
        val byMouse = event.inputEvent is MouseEvent
        val bySearch = event.place == ActionPlaces.ACTION_SEARCH
        if (!byMouse && !bySearch) return

        val id = ActionManager.getInstance().getId(action) ?: return
        if (id.startsWith("keydocs.")) return
        val keys = KeymapManager.getInstance().activeKeymap.getShortcuts(id)
            .filterIsInstance<KeyboardShortcut>()
            .map { KeymapUtil.getShortcutText(it) }
            .distinct()
        if (keys.isEmpty()) return
        val name = action.templatePresentation.text?.takeIf { it.isNotBlank() } ?: return
        if (!KeyTipSettings.shouldShow(id)) return

        NotificationGroupManager.getInstance().getNotificationGroup("keydocs.keyTips")
            .createNotification("$name · ${keys.take(2).joinToString(" 또는 ")}", NotificationType.INFORMATION)
            .addAction(NotificationAction.createSimpleExpiring("이 기능 다시 안 보기") { KeyTipSettings.mute(id) })
            .addAction(NotificationAction.createSimpleExpiring("단축키 알림 끄기") { KeyTipSettings.enabled = false })
            .notify(project)
    }
}

object KeyTipSettings {
    private const val ENABLED = "keydocs.keyTips.enabled"
    private const val SEEN = "keydocs.keyTips.seen"
    private const val MUTED = "muted"
    private val props get() = PropertiesComponent.getInstance()

    var enabled: Boolean
        get() = props.getBoolean(ENABLED, true)
        set(v) = props.setValue(ENABLED, v, true)

    private fun seen(): JsonObject = try {
        props.getValue(SEEN)?.let { JsonParser.parseString(it).asJsonObject } ?: JsonObject()
    } catch (_: Exception) {
        JsonObject()
    }

    /** 하루 한 번만 true, 호출 시 오늘 날짜 기록 */
    fun shouldShow(id: String): Boolean {
        val all = seen()
        val today = LocalDate.now().toString()
        val last = all.get(id)?.asString
        if (last == MUTED || last == today) return false
        all.addProperty(id, today)
        props.setValue(SEEN, all.toString())
        return true
    }

    fun mute(id: String) {
        val all = seen()
        all.addProperty(id, MUTED)
        props.setValue(SEEN, all.toString())
    }
}

class ToggleKeyTipsAction : DumbAwareToggleAction() {
    override fun isSelected(e: AnActionEvent) = KeyTipSettings.enabled

    override fun setSelected(e: AnActionEvent, state: Boolean) {
        KeyTipSettings.enabled = state
    }

    override fun getActionUpdateThread() = ActionUpdateThread.BGT
}
