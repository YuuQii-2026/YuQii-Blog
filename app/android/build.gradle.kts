allprojects {
    repositories {
        maven { url = uri("https://maven.aliyun.com/repository/google") }
        maven { url = uri("https://maven.aliyun.com/repository/public") }
        google()
        mavenCentral()
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
subprojects {
    afterEvaluate {
        val androidExt = extensions.findByName("android")
        if (androidExt != null && project.name != "app") {
            try {
                val getSdk = androidExt.javaClass.methods.firstOrNull {
                    it.name == "getCompileSdk" && it.parameterCount == 0
                }
                val cur = (getSdk?.invoke(androidExt) as? Int) ?: 0
                if (cur < 36) {
                    val setSdk = androidExt.javaClass.methods.firstOrNull {
                        it.name == "setCompileSdk" && it.parameterCount == 1 &&
                            (it.parameterTypes[0] == Int::class.java || it.parameterTypes[0] == Integer::class.java)
                    }
                    setSdk?.invoke(androidExt, 36)
                }
            } catch (_: Exception) {
            }
        }
    }
}
subprojects {
    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
