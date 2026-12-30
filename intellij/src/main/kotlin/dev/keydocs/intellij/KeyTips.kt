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
import dev.keydocs.intellij.KeydocsEngine.Companion.tr
import java.awt.event.MouseEvent
import java.time.LocalDate

class KeyTipListener : AnActionListener {
    override fun beforeActionPerformed(action: AnAction, event: AnActionEvent) {
        if (!KeyTipSettings.enabled) return
        val project = event.project ?: return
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
            .createNotification("$name · ${keys.take(2).joinToString(tr(" 또는 ", " or "))}", NotificationType.INFORMATION)
            .addAction(NotificationAction.createSimpleExpiring(tr("이 기능 다시 안 보기", "Don't show for this action")) { KeyTipSettings.mute(id) })
            .addAction(NotificationAction.createSimpleExpiring(tr("단축키 알림 끄기", "Turn off shortcut tips")) { KeyTipSettings.enabled = false })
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
    override fun update(e: AnActionEvent) {
        super.update(e)
        e.presentation.text = tr("keydocs: 단축키 알림", "keydocs: Shortcut Tips")
    }

    override fun isSelected(e: AnActionEvent) = KeyTipSettings.enabled

    override fun setSelected(e: AnActionEvent, state: Boolean) {
        KeyTipSettings.enabled = state
    }

    override fun getActionUpdateThread() = ActionUpdateThread.BGT
}
