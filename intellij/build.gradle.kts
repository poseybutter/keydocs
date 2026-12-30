import java.util.Properties

plugins {
    id("org.jetbrains.kotlin.jvm") version "2.5.0"
    id("org.jetbrains.intellij.platform") version "2.20.1"
}

group = "dev.keydocs"
version = "0.2.0"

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
    pluginVerification {
        ides { if (ideaPath != null) local(ideaPath) else recommended() }
    }
}

tasks.processResources {
    val webview = layout.projectDirectory.dir("../vscode/webview").asFile
    from(webview) { into("webview") }
    val engine = layout.projectDirectory.file("../vscode/dist-engine/engine.js").asFile
    from(engine) { into("webview") }
    doFirst {
        check(webview.resolve("index.html").exists()) { "vscode/webview 없음. 루트에서 npm run build:webview -w vscode 먼저" }
        check(engine.exists()) { "vscode/dist-engine 없음. 루트에서 npm run build:engine -w vscode 먼저" }
    }
}
