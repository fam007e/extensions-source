dependencyResolutionManagement {
    @Suppress("UnstableApiUsage")
    repositories {
        google()
        // Google's Maven Central mirror, as Maven Central rate-limits shared CI runners
        if (System.getenv("CI") == "true") maven(url = "https://maven-central.storage-download.googleapis.com/maven2/")
        mavenCentral()
        gradlePluginPortal()
    }
    versionCatalogs {
        create("libs") {
            from(files("../libs.versions.toml"))
        }
        create("kei") {
            from(files("../kei.versions.toml"))
        }
    }
    components.all {
        allVariants {
            withDependencies {
                forEach {
                    if (it.group == "org.bouncycastle") {
                        it.version {
                            require("1.86")
                        }
                    }
                }
            }
        }
    }
}

rootProject.name = "build-logic"
