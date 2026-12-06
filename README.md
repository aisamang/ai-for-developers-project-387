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

## Происхождение

Приложение перенесено из проекта «Календарь звонков» ([aisamang/ai-for-developers-project-386](https://github.com/aisamang/ai-for-developers-project-386)). Там остались карта решений ([#1](https://github.com/aisamang/ai-for-developers-project-386/issues/1)), спецификация ([#10](https://github.com/aisamang/ai-for-developers-project-386/issues/10)), тикеты и [PR #20](https://github.com/aisamang/ai-for-developers-project-386/pull/20). Решения (ADR) и словарь перенесены в `docs/adr/` и `GLOSSARY.md`. Адрес трекера в `AGENTS.md` обновлён на этот репозиторий.

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой, поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из таких проектов.
