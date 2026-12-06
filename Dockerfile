# syntax=docker/dockerfile:1
# Приложение целиком (backend + собранный frontend) в одном контейнере.
# Версии инструментов совпадают с mise.toml.

# ---- 1. Контракт, SDK и сборка фронтенда ----
FROM node:24.22.3-slim AS frontend
RUN npm install -g pnpm@12.24.0
WORKDIR /app
COPY typespec/package.json typespec/pnpm-lock.yaml typespec/
COPY frontend/package.json frontend/pnpm-lock.yaml frontend/
RUN pnpm --dir typespec install --frozen-lockfile \
 && pnpm --dir frontend install --frozen-lockfile
COPY typespec typespec
RUN pnpm --dir typespec build
COPY frontend frontend
RUN pnpm --dir frontend generate && pnpm --dir frontend exec vite build

# ---- 2. Jar с фронтендом в static-ресурсах ----
FROM eclipse-temurin:21.0.13_9-jdk AS backend
WORKDIR /app/backend
COPY backend/gradlew backend/settings.gradle.kts backend/build.gradle.kts ./
COPY backend/gradle gradle
RUN ./gradlew --no-daemon dependencies > /dev/null
COPY backend/src src
COPY --from=frontend /app/typespec/tsp-output /app/typespec/tsp-output
COPY --from=frontend /app/frontend/dist src/main/resources/static
RUN ./gradlew --no-daemon bootJar -x test && cp build/libs/app.jar /app/app.jar

# ---- 3. Рантайм ----
FROM eclipse-temurin:21.0.13_9-jre
RUN useradd --system --uid 10001 app
USER app
WORKDIR /app
COPY --from=backend /app/app.jar app.jar
# Демо-настройка деплоя (не поведение по умолчанию приложения): создать Типы
# встреч short и long при старте. Владелец может создавать Типы и сам в
# /admin/event-types; для чистого старта задайте CALENDAR_SEED_EVENT_TYPES=false.
# Профили dev/test не включаются, время сервера не фиксируется.
ENV CALENDAR_SEED_EVENT_TYPES=true
# Порт слушается из PORT (по умолчанию 8080), адрес 0.0.0.0.
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
