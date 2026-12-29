import java.util.Properties

// keydocs IntelliJ 플러그인 : 코드 검사(vscode/src/engine.ts) + 오른쪽 툴 창에 VS Code 사이드바와 같은 화면(vscode/webview). 둘 다 JCEF에서 돌아요
plugins {
    id("org.jetbrains.kotlin.jvm") version "2.5.0"
    id("org.jetbrains.intellij.platform") version "2.20.1"
}

group = "dev.keydocs"
version = "0.1.0"

// local.properties(gitignore)의 ideaPath: 이 PC에 깔린 IntelliJ로 개발 (IDE를 새로 안 받아요)
val local = Properties().apply {
    val f = file("local.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
val ideaPath: String? = local.getProperty("ideaPath")

repositories {
    mavenCentral()
    intellijPlatform { defaultRepositories() }
}

dependencies {
    intellijPlatform {
        if (ideaPath != null) local(ideaPath) else intellijIdea("2026.3.2")
        // 2026.3부터 JCEF가 플랫폼 본체가 아니라 같이 깔린 플러그인
        bundledPlugin("com.intellij.modules.jcef")
        pluginVerifier()
    }
}

kotlin { jvmToolchain(25) }

intellijPlatform {
    pluginConfiguration {
        ideaVersion { sinceBuild = "263" }
    }
    buildSearchableOptions = false
    // ./gradlew verifyPlugin: JetBrains Marketplace 심사와 같은 호환성 검사
    pluginVerification {
        ides { if (ideaPath != null) local(ideaPath) else recommended() }
    }
}

// 사이드바 화면: 루트에서 npm run build:webview -w vscode 로 만든 결과를 플러그인 리소스 webview/에 넣어요
tasks.processResources {
    val webview = layout.projectDirectory.dir("../vscode/webview").asFile
    from(webview) { into("webview") }
    // 코드 검사: npm run build:engine -w vscode 결과
    val engine = layout.projectDirectory.file("../vscode/dist-engine/engine.js").asFile
    from(engine) { into("webview") }
    doFirst {
        check(webview.resolve("index.html").exists()) { "vscode/webview 없음. 루트에서 npm run build:webview -w vscode 먼저" }
        check(engine.exists()) { "vscode/dist-engine 없음. 루트에서 npm run build:engine -w vscode 먼저" }
    }
}
