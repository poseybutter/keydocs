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

// 단축키 알림: 단축키가 있는 기능을 마우스(메뉴 · 우클릭 · 툴바)나 Find Action으로 실행하면 그 단축키를 알려 줘요.
// 키는 우리 데이터가 아니라 IDE의 지금 키맵에서 (사용자가 바꾼 키도 그대로 맞음)
// 덜 귀찮게: 같은 기능은 하루 한 번, "이 기능 다시 안 보기" · "단축키 알림 끄기"
class KeyTipListener : AnActionListener {
    override fun beforeActionPerformed(action: AnAction, event: AnActionEvent) {
        if (!KeyTipSettings.enabled) return
        val project = event.project ?: return
        // 키보드로 실행했으면 이미 아는 것. Find Action(Enter)은 찾아서 실행한 거라 알려 줘요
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

/** 켜기 · 끄기, 기능별 마지막으로 알린 날짜 · 다시 안 보기 (IDE 전체 설정) */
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

    /** 오늘 아직 안 알렸고 다시 안 보기도 아니면 true (그리고 오늘 날짜로 기록) */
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

/** 도구 메뉴 · Find Action "keydocs: 단축키 알림" 켜기 · 끄기 */
class ToggleKeyTipsAction : DumbAwareToggleAction() {
    override fun isSelected(e: AnActionEvent) = KeyTipSettings.enabled

    override fun setSelected(e: AnActionEvent, state: Boolean) {
        KeyTipSettings.enabled = state
    }

    override fun getActionUpdateThread() = ActionUpdateThread.BGT
}
