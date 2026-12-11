@file:Suppress("ktlint:standard:kdoc")

pluginManagement {
    includeBuild("gradle/build-logic")
    repositories {
        google()
        // Google's Maven Central mirror, as Maven Central rate-limits shared CI runners
        if (System.getenv("CI") == "true") maven(url = "https://maven-central.storage-download.googleapis.com/maven2/")
        mavenCentral()
        gradlePluginPortal()
        maven(url = "https://www.jitpack.io")
    }
}

buildscript {
    repositories {
        mavenCentral()
        google()
    }
    dependencies {
        // Explicit overrides to satisfy Dependabot's scanner for settings.gradle.kts
        classpath("org.jdom:jdom2:2.0.6.1")
        classpath("org.bitbucket.b_c:jose4j:0.9.7")
        classpath("org.apache.commons:commons-lang3:3.21.0")
        classpath("org.apache.httpcomponents:httpclient:4.5.14")
        classpath("com.google.guava:guava:33.8.0-jre")
        classpath("org.json:json:20260814")
        classpath("org.bouncycastle:bcpkix-jdk18on:1.86")
        classpath("org.bouncycastle:bcprov-jdk18on:1.86")
        classpath("org.apache.logging.log4j:log4j-core:2.26.1")
        classpath("org.apache.logging.log4j:log4j-api:2.26.1")
        classpath("io.netty:netty-codec-http2:4.2.17.Final")
        classpath("io.netty:netty-handler:4.2.17.Final")
        classpath("io.netty:netty-codec-http:4.2.17.Final")
        classpath("io.netty:netty-codec:4.2.17.Final")
        classpath("io.netty:netty-common:4.2.17.Final")
    }
}

dependencyResolutionManagement {
    versionCatalogs {
        create("kei") {
            from(files("gradle/kei.versions.toml"))
        }
    }
    @Suppress("UnstableApiUsage")
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    @Suppress("UnstableApiUsage")
    repositories {
        google()
        // Google's Maven Central mirror, as Maven Central rate-limits shared CI runners
        if (System.getenv("CI") == "true") maven(url = "https://maven-central.storage-download.googleapis.com/maven2/")
        mavenCentral()
        maven(url = "https://www.jitpack.io")
    }

    components.all {
        allVariants {
            withDependencies {
                forEach {
                    if (it.group == "io.netty") {
                        it.version {
                            require("4.2.17.Final")
                        }
                    }
                    if (it.group == "org.apache.logging.log4j") {
                        it.version {
                            require("2.26.1")
                        }
                    }
                    if (it.group == "org.bouncycastle") {
                        it.version {
                            require("1.86")
                        }
                    }
                    if (it.group == "com.google.guava" && it.name == "guava") {
                        it.version {
                            require("33.8.0-jre")
                        }
                    }
                    if (it.group == "org.json" && it.name == "json") {
                        it.version {
                            require("20260814")
                        }
                    }
                    if (it.group == "org.bitbucket.b_c" && it.name == "jose4j") {
                        it.version {
                            require("0.9.7")
                        }
                    }
                    if (it.group == "org.jdom" && it.name == "jdom2") {
                        it.version {
                            require("2.0.6.1")
                        }
                    }
                    if (it.group == "org.apache.commons" && it.name == "commons-lang3") {
                        it.version {
                            require("3.21.0")
                        }
                    }
                    if (it.group == "org.apache.httpcomponents" && it.name == "httpclient") {
                        it.version {
                            require("4.5.14")
                        }
                    }
                }
            }
        }
    }
}

rootProject.name = "Keiyoushi"

/**
 * Add or remove modules to load as needed for local development here.
 */
loadAllIndividualExtensions()
// loadIndividualExtension("all", "mangadex")

/**
 * ===================================== COMMON CONFIGURATION ======================================
 */
include(":core")
include(":stub")
include(":compiler")
include(":lint-rules")

// Load all modules under /lib
File(rootDir, "lib").eachDir { include("lib:${it.name}") }

// Load all modules under /lib-multisrc
File(rootDir, "lib-multisrc").eachDir { include("lib-multisrc:${it.name}") }

/**
 * ======================================== HELPER FUNCTION ========================================
 */
fun loadAllIndividualExtensions() {
    File(rootDir, "src").eachDir { dir ->
        dir.eachDir { subdir ->
            include("src:${dir.name}:${subdir.name}")
        }
    }
}
fun loadIndividualExtension(lang: String, name: String) {
    include("src:$lang:$name")
}

fun File.eachDir(block: (File) -> Unit) {
    val files = listFiles() ?: return
    for (file in files) {
        if (file.isDirectory && file.name != ".gradle" && file.name != "build") {
            block(file)
        }
    }
}
