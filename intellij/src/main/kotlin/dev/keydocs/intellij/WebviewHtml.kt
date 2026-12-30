package dev.keydocs.intellij

import com.intellij.openapi.editor.colors.EditorColorsManager
import com.intellij.ui.JBColor
import com.intellij.ui.scale.JBUIScale
import com.intellij.util.ui.JBUI
import com.intellij.util.ui.UIUtil
import java.awt.Color

// 웹 빌드 index.html → JCEF용 HTML: acquireVsCodeApi 대체 · 저장값 · 테마 변수 추가
object WebviewHtml {
    fun build(raw: String, state: String, bridgeJs: String): String {
        val dark = !JBColor.isBright()
        val head = """
    <meta name="keydocs-state" content="${escapeAttr(state)}">
    <style>:root{${themeVars()}}</style>
    <script>
      // IntelliJ 플러그인 → JCEF 창구 (VS Code webview API와 같은 모양)
      window.acquireVsCodeApi = () => ({ postMessage: (m) => { const msg = JSON.stringify(m); $bridgeJs } });
    </script>"""
        return raw
            .replace(Regex("""\s*<link rel="icon"[^>]*>"""), "")
            .replaceFirst("<head>", "<head>$head")
            .replaceFirst("<body>", """<body class="${if (dark) "vscode-dark" else "vscode-light"}">""")
    }

    private fun escapeAttr(s: String) = s.replace("&", "&amp;").replace("\"", "&quot;").replace("<", "&lt;").replace(">", "&gt;")

    private fun css(c: Color) = "rgba(${c.red},${c.green},${c.blue},${"%.3f".format(java.util.Locale.ROOT, c.alpha / 255f)})"

    private fun named(key: String, fallback: Color): Color = JBColor.namedColor(key, fallback)

    private fun themeVars(): String {
        val bg = named("ToolWindow.background", UIUtil.getPanelBackground())
        val fg = UIUtil.getLabelForeground()
        val muted = UIUtil.getContextHelpForeground()
        val border = JBColor.border()
        val link = JBUI.CurrentTheme.Link.Foreground.ENABLED
        val focus = JBUI.CurrentTheme.Focus.focusColor()
        val scheme = EditorColorsManager.getInstance().globalScheme
        // IDE 배율이 포함된 Swing 글자 크기 → CSS px
        val font = UIUtil.getLabelFont()
        val fontPx = font.size2D / JBUIScale.scale(1f)
        val editorPx = scheme.editorFontSize2D / JBUIScale.scale(1f)
        val vars = mapOf(
            "sideBar-background" to css(bg),
            "editor-background" to css(scheme.defaultBackground),
            "foreground" to css(fg),
            "descriptionForeground" to css(muted),
            "widget-border" to css(border),
            "sideBarSectionHeader-border" to css(border),
            "sideBarSectionHeader-background" to "transparent",
            "sideBarSectionHeader-foreground" to css(fg),
            "textLink-foreground" to css(link),
            "textLink-activeForeground" to css(JBUI.CurrentTheme.Link.Foreground.HOVERED),
            "textCodeBlock-background" to css(scheme.defaultBackground),
            "editorWidget-background" to css(scheme.defaultBackground),
            "textBlockQuote-background" to css(named("Banner.infoBackground", bg)),
            "input-background" to css(UIUtil.getTextFieldBackground()),
            "input-foreground" to css(UIUtil.getTextFieldForeground()),
            "input-placeholderForeground" to css(muted),
            "input-border" to css(named("Component.borderColor", border)),
            "focusBorder" to css(focus),
            "dropdown-background" to css(named("ComboBox.background", UIUtil.getTextFieldBackground())),
            "dropdown-foreground" to css(fg),
            "dropdown-border" to css(named("Component.borderColor", border)),
            "button-background" to css(named("Button.default.startBackground", link)),
            "button-foreground" to css(named("Button.default.foreground", Color.WHITE)),
            "list-hoverBackground" to css(JBUI.CurrentTheme.List.Hover.background(true)),
            "list-inactiveSelectionBackground" to css(JBUI.CurrentTheme.List.Selection.background(false)),
            "list-focusBackground" to css(JBUI.CurrentTheme.List.Selection.background(true)),
            "statusBar-background" to css(named("StatusBar.background", bg)),
            "statusBar-foreground" to css(fg),
            "editorWarning-foreground" to css(named("Label.warningForeground", JBColor.ORANGE)),
            "badge-background" to css(named("Counter.background", muted)),
            "badge-foreground" to css(named("Counter.foreground", bg)),
            "font-family" to "\"${font.family}\", system-ui, sans-serif",
            "font-size" to "${fontPx}px",
            "editor-font-family" to "\"${scheme.editorFontName}\", monospace",
            "editor-font-size" to "${editorPx}px",
        )
        return vars.entries.joinToString(";") { "--vscode-${it.key}:${it.value}" }
    }
}
