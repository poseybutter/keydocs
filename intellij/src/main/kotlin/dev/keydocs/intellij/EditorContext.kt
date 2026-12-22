package dev.keydocs.intellij

import com.intellij.openapi.vfs.VirtualFile

// 편집기 상황 → 사이드바가 먼저 보여줄 것 (vscode/src/editorContext.ts · diagnostics.ts의 Kotlin판, 규칙 같게 유지)
// 시험판: 커서 위치 옵션 객체(scope)는 아직 없음
object EditorContext {
    private val TRACES = listOf(
        "swiper" to Regex("""from\s+["']swiper|require\(\s*["']swiper|\bnew\s+Swiper\s*\("""),
        "gsap" to Regex("""from\s+["']gsap|require\(\s*["']gsap|\bgsap\s*\.|\bScrollTrigger\b"""),
        "lenis" to Regex("""from\s+["']lenis|require\(\s*["']lenis|\bnew\s+Lenis\s*\("""),
        "jquery" to Regex("""from\s+["']jquery|require\(\s*["']jquery|\bjQuery\s*\(|\$\(\s*(?:document|window|["'`])"""),
        "react" to Regex("""from\s+["']react["']|require\(\s*["']react["']\)"""),
    )
    private const val SCAN = 20_000

    // IntelliJ는 VS Code languageId가 없어서 확장자로
    private val LANG = mapOf(
        "scss" to "scss", "sass" to "sass", "css" to "css", "html" to "html", "htm" to "html",
        "vue" to "vue", "svelte" to "svelte", "jsx" to "javascriptreact", "tsx" to "typescriptreact",
        "js" to "javascript", "mjs" to "javascript", "cjs" to "javascript", "ts" to "typescript", "mts" to "typescript",
    )
    private val BY_LANG = mapOf(
        "scss" to listOf("scss"), "sass" to listOf("scss"), "css" to listOf("scss"),
        "html" to listOf("emmet"), "vue" to listOf("emmet"), "svelte" to listOf("emmet"),
        "javascript" to listOf("javascript"), "typescript" to listOf("javascript"),
        "javascriptreact" to listOf("react"), "typescriptreact" to listOf("react"),
    )
    private val ALWAYS = mapOf(
        "html" to listOf("emmet"), "vue" to listOf("emmet"), "svelte" to listOf("emmet"),
        "scss" to listOf("scss"), "sass" to listOf("scss"),
    )
    private val NPM = listOf("swiper", "gsap", "lenis", "jquery", "react", "sass")

    fun categories(file: VirtualFile, text: CharSequence): List<String> {
        val lang = LANG[file.extension?.lowercase()] ?: ""
        val head = text.subSequence(0, minOf(text.length, SCAN))
        val found = TRACES.filter { it.second.containsMatchIn(head) }.map { it.first }
        val out = if (found.isNotEmpty()) found + ALWAYS[lang].orEmpty() else BY_LANG[lang].orEmpty()
        return out.distinct()
    }

    /** 파일에서 위로 올라가며 가장 가까운 node_modules/<패키지>/package.json 버전 */
    fun versions(file: VirtualFile): Map<String, String> {
        val out = mutableMapOf<String, String>()
        for (lib in NPM) {
            var dir = file.parent
            var i = 0
            while (dir != null && i++ < 30) {
                val pkg = dir.findFileByRelativePath("node_modules/$lib/package.json")
                val version = pkg?.let { readVersion(String(it.contentsToByteArray(), Charsets.UTF_8)) }
                if (version != null) {
                    out[lib] = version
                    break
                }
                dir = dir.parent
            }
        }
        return out
    }

    private fun readVersion(json: String): String? = try {
        com.google.gson.JsonParser.parseString(json).asJsonObject.get("version")?.asString
    } catch (_: Exception) {
        null // 깨진 package.json은 없는 걸로
    }
}
