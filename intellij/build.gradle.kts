import java.util.Properties

plugins {
    id("org.jetbrains.kotlin.jvm") version "2.5.0"
    id("org.jetbrains.intellij.platform") version "2.20.1"
}

group = "dev.keydocs"
version = "0.2.0"

// 설치된 IntelliJ 경로: local.properties의 ideaPath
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
        // 2026.3부터 JCEF는 별도 번들 플러그인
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
    // JetBrains Marketplace 심사와 같은 호환성 검사
    pluginVerification {
        ides { if (ideaPath != null) local(ideaPath) else recommended() }
    }
}

// 사전 빌드: npm run build:webview -w vscode
tasks.processResources {
    val webview = layout.projectDirectory.dir("../vscode/webview").asFile
    from(webview) { into("webview") }
    // 사전 빌드: npm run build:engine -w vscode
    val engine = layout.projectDirectory.file("../vscode/dist-engine/engine.js").asFile
    from(engine) { into("webview") }
    doFirst {
        check(webview.resolve("index.html").exists()) { "vscode/webview 없음. 루트에서 npm run build:webview -w vscode 먼저" }
        check(engine.exists()) { "vscode/dist-engine 없음. 루트에서 npm run build:engine -w vscode 먼저" }
    }
}
