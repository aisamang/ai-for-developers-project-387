# AGENTS.md

Сервис бронирования звонков (учебный проект Хекслета). Сценарий и правила: `README.md`.

## Команды

Окружение — mise (версии в `mise.toml`). Установка: `mise install && mise run install`.

- `mise run check` — все проверки: `generate`, линтеры, типы, тесты фронтенда (Vitest) и бэкенда (JUnit, включая API-тесты по контракту) и браузерные сценарии Playwright (`e2e`); то же запускает CI
- `mise run lint | typecheck | test | e2e | generate` — по отдельности; `e2e` — браузерные сценарии Playwright (первый раз: `mise run install` ставит Chromium; сервер :8081 и фронтенд :5174 поднимаются на время теста, `mise daemons` на :8080/:5173 не мешают)
- `mise daemons start` / `stop` / `status` — backend (:8080) и frontend (:5173)
- Docker (всё приложение в одном контейнере): `docker build -t calendar:local .` и `docker run --rm -e PORT=8123 -p 8123:8123 calendar:local` (PORT по умолчанию 8080; демо-Типы `short`/`long` создаёт `CALENDAR_SEED_EVENT_TYPES=true`, по умолчанию в образе)

## Устройство

- `typespec/` — контракт API; `main.tsp` → `tsp-output/openapi.yaml`. Источник истины для API.
- `frontend/` — Vite + React + Mantine, тесты Vitest, линтер oxlint. SDK в `src/api` генерируется из OpenAPI (не в git, не править руками).
- `backend/` — Spring Boot + Gradle, тесты JUnit, форматирование Spotless (`./gradlew spotlessApply`). Сервер пишется вручную по контракту.
- `e2e/` — самостоятельный пакет Playwright (`@playwright/test`, свой lockfile); запускает настоящие backend (профиль `dev`, время фиксируется `calendar.fixed-now`) и frontend, без моков API. Отчёт: `e2e/playwright-report`.
- `calendar.fixed-now` (ISO-8601, например `2026-12-07T07:00:00Z`) подменяет часы сервера только в профилях `dev`/`test`; в продакшене игнорируется.
- Менять API: сначала `typespec/main.tsp`, затем `mise run generate`; она же генерирует серверные интерфейсы и модели в `backend/build/generated/openapi` (`org.openapi.generator`, только интерфейсы; в git не попадают).

## Агент в GitHub

Воркфлоу `.github/workflows/opencode.yml` вызывает агента командой `/oc` или `/opencode` в комментарии доверенного участника (описание в `README.md`). На раннере агент получает те же команды проверок: `mise run check`. Внешние каталоги запрещены в `opencode.json`.

## Правила

- Коммиты — Conventional Commits (`feat:`, `fix:`, `chore:` …); git-хук `commit-msg` (hk) отклоняет остальные.
- Заголовок PR и все коммиты агента — Conventional Commits (заголовок PR станет сообщением при мерже). Перед мержем проверить формат; опубликованную историю не переписывать.
- Критерии ревью — `REVIEW.md`; описание PR по шаблону `.github/pull_request_template.md` (проверки, риск, откат, ссылки на обращение, спецификацию, тикеты и согласование).
- Релизы: release-please (`.github/workflows/release-please.yml`) строит release-PR из Conventional Commits в `main`; `feat:` — minor, `fix:` — patch, `!` / `BREAKING CHANGE` — major.
- Коммит реализации ссылается на тикет, который он закрывает: `feat: запись на свободный слот (#12)`.
- Генерируемые пути (`frontend/src/api`, `typespec/tsp-output`, `backend/build/generated`) не править руками: меняем `typespec/main.tsp`, затем `mise run generate`.
- Сгенерированный SDK (`frontend/src/api`) не бросает исключения на HTTP-ошибки: результат вызова проверяем по `response?.status`/`error`, а в тестах мок возвращает resolved-ответ с ошибкой, а не reject.
- Не редактировать и не удалять `.github/workflows/hexlet-check.yml`.
- Версии инструментов менять только в `mise.toml`.

## Agent skills

Скиллы Мэтта Покока лежат в `.claude/skills/` (обновление: `npx skills@latest update`).

### Issue tracker

GitHub Issues репозитория `aisamang/ai-for-developers-project-387`, через `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Стандартные метки: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` и `docs/adr/` в корне. See `docs/agents/domain.md`.

## Происхождение

Приложение перенесено из проекта «Календарь звонков» (`aisamang/ai-for-developers-project-386`). Спецификация, карта решений и тикеты остались там и в этом репозитории не продублированы:

- карта и спецификация: [#1 Карта](https://github.com/aisamang/ai-for-developers-project-386/issues/1), [#10 Спецификация: запись на встречу](https://github.com/aisamang/ai-for-developers-project-386/issues/10);
- решения: [#2](https://github.com/aisamang/ai-for-developers-project-386/issues/2)–[#9](https://github.com/aisamang/ai-for-developers-project-386/issues/9) и ADR в `docs/adr/`;
- реализация: [PR #20](https://github.com/aisamang/ai-for-developers-project-386/pull/20).

Номера `#N` в `docs/adr/`, `GLOSSARY.md` и сообщениях перенесённых коммитов относятся к старому репозиторию. Новые тикеты ведутся здесь.
