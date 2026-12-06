plugins {
    java
    id("org.springframework.boot") version "4.2.0"
    id("io.spring.dependency-management") version "1.1.7"
    id("com.diffplug.spotless") version "8.12.0"
    id("org.openapi.generator") version "7.28.0"
}

group = "app.calendar"
version = "0.0.1-SNAPSHOT"

java {
    toolchain {
        languageVersion = JavaLanguageVersion.of(21)
    }
}

repositories {
    mavenCentral()
}

dependencies {
    implementation("org.springframework.boot:spring-boot-starter-actuator")
    implementation("org.springframework.boot:spring-boot-starter-validation")
    implementation("org.springframework.boot:spring-boot-starter-webmvc")
    testImplementation("org.springframework.boot:spring-boot-starter-actuator-test")
    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testImplementation("com.atlassian.oai:swagger-request-validator-mockmvc:2.44.9")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

// Серверные заготовки (интерфейсы API и модели) из контракта typespec/tsp-output/openapi.yaml.
// Контракт собирает `mise run generate` (pnpm --dir typespec build), он идёт до этой задачи.
openApiGenerate {
    generatorName = "spring"
    inputSpec = layout.projectDirectory.file("../typespec/tsp-output/openapi.yaml")
    outputDir = layout.buildDirectory.dir("generated/openapi")
    apiPackage = "app.calendar.api"
    modelPackage = "app.calendar.api.model"
    configOptions =
        mapOf(
            "interfaceOnly" to "true",
            "useSpringBoot4" to "true",
            "useJackson3" to "true",
            "useBeanValidation" to "true",
            "documentationProvider" to "none",
            "openApiNullable" to "false",
            "skipDefaultInterface" to "true",
        )
}

sourceSets {
    main {
        java.srcDir(layout.buildDirectory.dir("generated/openapi/src/main/java"))
    }
}

tasks.compileJava {
    dependsOn(tasks.openApiGenerate)
}

tasks.withType<Test> {
    useJUnitPlatform()
}

tasks.bootJar {
    archiveFileName = "app.jar"
}

spotless {
    java {
        target("src/**/*.java")
        googleJavaFormat()
    }
    kotlinGradle {
        ktlint()
    }
}
