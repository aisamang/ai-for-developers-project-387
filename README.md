# Календарь звонков (продолжение)


[![hexlet-check](https://github.com/aisamang/ai-for-developers-project-387/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/aisamang/ai-for-developers-project-387/actions)

Интегрируйте работу агентов в GitHub проект

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-for-developers
Как это должно работать: https://files.hexlet.app/a/2ipc5m

## Стек

- Backend: Java 21, Spring Boot, Gradle (`backend/`)
- Frontend: TypeScript, Vite, React, Mantine (`frontend/`)
- Контракт API: TypeSpec → OpenAPI → клиентский SDK и серверные интерфейсы (`typespec/`)
- Окружение и задачи: [mise](https://mise.jdx.dev/), git-хуки: hk
- Процесс: скиллы Мэтта Покока (`.claude/skills/`), настройки в `docs/agents/`, правила агента в `AGENTS.md`

## Установка



```bash
git clone https://github.com/aisamang/ai-for-developers-project-387.git
cd ai-for-developers-project-387
mise install       # Java, Node, pnpm, hk, pitchfork нужных версий
mise run install   # зависимости, Chromium для Playwright и git-хуки
```

## Использование

Публичного адреса пока нет, приложение запускается локально. Проще всего через Docker:

```bash
docker build -t calendar .
docker run --rm -e PORT=8080 -p 8080:8080 calendar   # http://localhost:8080
```

При старте создаются два Типа встреч: `short` (15 минут) и `long` (30 минут). Для чистого старта добавьте `-e CALENDAR_SEED_EVENT_TYPES=false`.

Для разработки:

```bash
mise daemons start   # backend :8080 и frontend :5173
mise daemons stop
mise run check       # generate, линтеры, типы, тесты фронтенда и API (JUnit) и Playwright e2e (то же в CI)
```

Страницы: `/book` — каталог и запись Гостя, `/admin` — записи Владельца, `/admin/event-types` — создание Типов встреч. Данные хранятся в памяти и сбрасываются при перезапуске ([ADR 0001](docs/adr/0001-in-memory-storage.md)).

## Сценарий: от типа встречи до записи в списке владельца

1. **Владелец создаёт тип встречи** на `/admin/event-types`: название, описание, слаг и длительность — 15 или 30 минут.
2. **Гость открывает каталог** `/book`, выбирает тип и попадает на `/book/<тип>` с днями и свободным временем на 14 дней.
3. **Гость выбирает день и время**, вводит имя и email и нажимает «Записаться». При смене дня время сбрасывается.
4. **Приложение создаёт запись** и показывает `/book/<тип>/confirmed`.
5. **Пересекающаяся запись отклоняется**, даже если у неё другой тип встречи.
6. **Владелец открывает `/admin`** и видит запись: тип, время, имя, email и комментарий гостя.

Рабочие часы и часовой пояс владельца задаются настройками сервера (`backend/src/main/resources/application.properties`; по умолчанию 09:00–18:00, Europe/Moscow).

## Агент в GitHub

Агент [OpenCode](https://opencode.ai/docs/github/) отвечает на команды в issue и pull request. Это тот же процесс, что и локально: скиллы лежат в `.claude/skills/`, настройки трекера в `docs/agents/`, правила в `AGENTS.md`. На раннере они берутся из репозитория вместе с кодом.

| | |
|---|---|
| Файл | `.github/workflows/opencode.yml`, настройки агента в `opencode.json` |
| События | `issue_comment` (обсуждение issue или PR) и `pull_request_review_comment` (комментарий к строке diff), только `types: [created]` |
| Команды (`mentions`) | `/opencode` и `/oc` |
| Кто может вызвать | `OWNER`, `MEMBER`, `COLLABORATOR`; комментарии ботов игнорируются |
| Модель | `opencode/big-pickle` (OpenCode Zen), ключ в секрете `OPENCODE_API_KEY` |
| Назначение | разбор задач (`to-spec`, `to-tickets`), реализация (`implement-spec`), ответы на вопросы по коду |
| Результат | комментарий от имени GitHub App в том же issue или PR; прогон виден во вкладке Actions, воркфлоу `opencode` |

Пример: `/oc запусти скилл to-spec по обсуждению этого issue`.

Права и ограничения:

- `contents: read`, `id-token: write` (токен GitHub App), `pull-requests: read`; `issues: write` нужен, чтобы `gh` в скиллах мог публиковать спецификацию и тикеты, для этого шаг агента получает `GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`.
- `actions/checkout` с `persist-credentials: false`.
- `timeout-minutes: 20` и `concurrency` по номеру issue или PR: параллельные запуски в одном обсуждении не пересекаются.
- В `opencode.json` обращение к файлам вне репозитория запрещено (`"external_directory": "deny"`), на раннере некому подтвердить запрос.
- Ключ модели хранится только в Secrets. Воркфлоу не использует `pull_request_target` и не исполняет код PR из форков, а вызвать агента могут только доверенные участники.
- Остановить: Actions → прогон → Cancel workflow; отключить будущие запуски: Disable workflow; при необходимости отозвать ключ у провайдера.

Проверка работы агента ([issue #2](https://github.com/aisamang/ai-for-developers-project-387/issues/2)): по `/oc` агент прочитал `docs/agents/` и `AGENTS.md` и верно назвал трекер (GitHub Issues этого репозитория), скиллы `to-spec`, `to-tickets` и `implement-spec` и команду проверок `mise run check`, а через `gh` прочитал список issue. Серые прогоны `skipped` после его ответов — это сработавший фильтр на ботов.

Установка: поставить [OpenCode GitHub App](https://github.com/apps/opencode-agent) на репозиторий и добавить секрет в Settings → Secrets and variables → Actions.

Отличие от локального запуска: локальный агент работает с вашей рабочей копией и вашими глобальными скиллами, агент в GitHub стартует на чистом раннере и видит только то, что лежит в репозитории.

## Автотриаж новых обращений

| | |
|---|---|
| Файл | `.github/workflows/opencode-triage.yml` |
| Событие | `issues`, только `types: [opened]` |
| Модель | `opencode/big-pickle` (ключ `OPENCODE_API_KEY`) |
| Назначение | предварительный разбор нового обращения по скиллу `triage`: агент проверяет, что приложение уже умеет, и либо задаёт вопросы (метка `needs-info`), либо предлагает следующий шаг (метка `needs-triage`) |
| Результат | комментарий в issue от `opencode-agent`; прогон `opencode-triage` в Actions |

Фильтры и ограничения:

- Запускается только для автора `OWNER`, `MEMBER` или `COLLABORATOR`; обращения ботов пропускаются.
- Тикеты, подготовленные `to-spec` и `to-tickets`, имеют метку `ready-for-agent` (а также `ready-for-human`, `wontfix`) и повторно не разбираются: условие `if` отсекает их до запуска агента. Метки описаны в `docs/agents/triage-labels.md`.
- `timeout-minutes: 10`, `concurrency` по номеру issue.
- Права: `contents: read`, `id-token: write`, `issues: write`, `pull-requests: read`; шаг агента получает `GH_TOKEN`.
- Агент не меняет код, не создаёт спецификацию и тикеты и не закрывает обращение: дальше решает человек, спецификацию по согласованному обсуждению запускают командой `/oc` (скиллы `to-spec`, затем `to-tickets`).

Проверка автотриажа: новое обращение [#12](https://github.com/aisamang/ai-for-developers-project-387/issues/12) получило разбор агента и метки `enhancement`, `needs-triage` (прогон `opencode-triage` в Actions); обращение [#13](https://github.com/aisamang/ai-for-developers-project-387/issues/13) с меткой `ready-for-agent` пропущено (`skipped`). Оба обращения тестовые и закрыты.

Пример цепочки: [#5 обращение](https://github.com/aisamang/ai-for-developers-project-387/issues/5) → [#6 спецификация](https://github.com/aisamang/ai-for-developers-project-387/issues/6) → тикеты [#7](https://github.com/aisamang/ai-for-developers-project-387/issues/7), [#8](https://github.com/aisamang/ai-for-developers-project-387/issues/8), [#9](https://github.com/aisamang/ai-for-developers-project-387/issues/9), [#10](https://github.com/aisamang/ai-for-developers-project-387/issues/10).

## Ревью и проверка pull request

| Воркфлоу | Событие | Назначение и результат |
|---|---|---|
| `opencode-review.yml` | `pull_request` (`opened`, `synchronize`, `reopened`, `ready_for_review`) | Независимое авторевью обычным OpenCode CLI (`opencode run`, модель `opencode/big-pickle`): читает `REVIEW.md`, `AGENTS.md`, описание PR, спецификацию, тикеты и согласование по ссылкам, diff и результаты CI. Публикует комментарий `gh pr comment`, код не меняет (запись, оболочка и внешние каталоги запрещены в `OPENCODE_CONFIG_CONTENT`). |
| `verify-pr.yml` | `pull_request` | Независимая браузерная проверка: приложение запускается из точного head SHA PR (не из merge-коммита), Playwright проходит основной и соседний сценарии. Артефакт `pr-verification-<SHA>` содержит `sha.txt`, `result.txt` и trace; перед мержем сверьте SHA с текущим head PR. Секрета модели у задания нет. |
| `opencode.yml` | `issue_comment`, `pull_request_review_comment` | Интерактивный агент по команде `/oc` или `/opencode`: реализация (`implement-spec`) и правки в ветке PR. Общий комментарий приходит событием `issue_comment`, комментарий к строке diff — `pull_request_review_comment` вместе с путём, строкой и diff. |

Авторевью:

- Запускается для веток своего репозитория; PR из fork секрет модели не получают, `pull_request_target` не используется.
- Автор: владелец, участники или приложение агента (`opencode-agent[bot]`). Фильтра «автор не бот» нет: PR агента тоже получает ревью. В `opencode.yml` боты по-прежнему игнорируются, чтобы агент не отвечал сам себе.
- Права: `contents: read`, `issues: read`, `actions: read`, `checks: read`, `statuses: read`, `pull-requests: write`; `timeout-minutes: 15`; `concurrency` с `cancel-in-progress: true` отменяет устаревшее ревью того же PR.
- Критерии календаря записаны в `REVIEW.md` и передаются ревьюеру в запросе воркфлоу.
- Комментарий ревью сам исправление не запускает: человек разбирает замечание и передаёт подтверждённое агенту командой `/oc`.

Предел запусков на PR (`opencode.yml`): до вызова модели задание `gate` без секрета модели считает допущенные запуски этого PR по истории Actions (прогон, где стартовало задание `agent`, стоит `run_attempt` попыток; отмена, тайм-аут и Re-run расходуют попытку). Предел задаёт переменная репозитория `OPENCODE_PR_BUDGET` (по умолчанию 3). При исчерпании задание `agent` не запускается, а отдельное задание `report` без модели комментирует PR: причина `limit_exhausted`, последний SHA, ссылка на логи, статус «нужен человек». Остановки по таймауту, сбою инструмента и ошибке агента получают причины `timeout`, `infra`, `agent_failed`. Новый PR получает новый бюджет; ограничение не покрывает все расходы по issue и действует при сохранённой истории и неизменённой конфигурации воркфлоу.

Шаблон PR (`.github/pull_request_template.md`) содержит проверки, риск и способ отката. Формат коммитов — Conventional Commits; итоговое сообщение при мерже берётся из заголовка PR, его нужно проверить. После мержа в `main` `release-please` обновляет release-PR.

## Происхождение

Приложение перенесено из проекта «Календарь звонков» ([aisamang/ai-for-developers-project-386](https://github.com/aisamang/ai-for-developers-project-386)). Там остались карта решений ([#1](https://github.com/aisamang/ai-for-developers-project-386/issues/1)), спецификация ([#10](https://github.com/aisamang/ai-for-developers-project-386/issues/10)), тикеты и [PR #20](https://github.com/aisamang/ai-for-developers-project-386/pull/20). Решения (ADR) и словарь перенесены в `docs/adr/` и `GLOSSARY.md`. Адрес трекера в `AGENTS.md` обновлён на этот репозиторий.

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой, поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из таких проектов.
