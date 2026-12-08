// Сводка Lighthouse-отчётов для агента: audit/*.json -> audit/summary.md и audit/findings.json.
// Запуск: node .github/scripts/audit-summary.mjs <каталог audit> [ожидаемые страницы...] [--demo]
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2).filter((a) => a !== '--demo')
const dir = args[0] ?? 'audit'
const expected = args.slice(1)
const demo = process.argv.includes('--demo')
const THRESHOLD = 0.9 // аудит с оценкой ниже считается находкой (шкала 0–1, в тексте сводки — проценты)
const findings = []
const pages = []

const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.lighthouse.json')) : []
for (const file of files) {
  const report = JSON.parse(readFileSync(join(dir, file), 'utf8'))
  const key = file.replace('.lighthouse.json', '')
  const scores = Object.fromEntries(
    Object.values(report.categories).map((c) => [c.id, Math.round((c.score ?? 0) * 100)]),
  )
  pages.push({ key, url: report.finalDisplayedUrl ?? report.requestedUrl, scores })
  for (const category of Object.values(report.categories)) {
    for (const ref of category.auditRefs) {
      const audit = report.audits[ref.id]
      if (ref.weight > 0 && audit.score !== null && audit.score < THRESHOLD) {
        findings.push({
          id: `${key}/${ref.id}`,
          page: key,
          url: report.finalDisplayedUrl ?? report.requestedUrl,
          category: category.id,
          audit: ref.id,
          title: audit.title,
          score: audit.score,
          value: audit.displayValue ?? null,
        })
      }
    }
  }
}

// Одна находка может входить в несколько категорий: оставляем одну запись на страницу и аудит.
const unique = [...new Map(findings.map((f) => [f.id, f])).values()]

if (demo) {
  unique.push({
    id: 'demo/training-slow-lcp',
    page: 'demo',
    url: 'учебный отчёт',
    category: 'performance',
    audit: 'training-slow-lcp',
    title: 'УЧЕБНАЯ находка: медленная отрисовка главного элемента (LCP)',
    score: 0.3,
    value: '4,8 с (учебное значение, не измерение приложения)',
    training: true,
  })
}

mkdirSync(dir, { recursive: true })
const missing = expected.filter((key) => !pages.some((p) => p.key === key))
const status = pages.length === 0 ? 'no_data' : missing.length > 0 ? 'partial' : 'ok'
const lines = [`# Сводка аудита`, '', `Статус данных: **${status}**`, '']
if (status === 'no_data') {
  lines.push(
    'Данных нет: приложение было недоступно или отчёты не собраны. Это не подтверждает, что проблем нет, и не подтверждает исправление прежних находок.',
  )
}
if (status === 'partial') {
  lines.push(
    `Данные неполные: нет отчётов для страниц ${missing.map((m) => `\`${m}\``).join(', ')}. Это не подтверждает, что на них нет проблем или что прежние находки исправлены.`,
  )
}
for (const p of pages) {
  lines.push(`- \`${p.key}\` (${p.url}): ${Object.entries(p.scores).map(([k, v]) => `${k} ${v}`).join(', ')}`)
}
lines.push('', `## Находки (оценка аудита ниже ${THRESHOLD * 100}): ${unique.length}`, '')
for (const f of unique) {
  lines.push(`- \`${f.id}\` — ${f.title} (категория ${f.category}, оценка ${Math.round(f.score * 100)}${f.value ? `, ${f.value}` : ''})${f.training ? ' **[учебная]**' : ''}`)
}
writeFileSync(join(dir, 'summary.md'), lines.join('\n') + '\n')
writeFileSync(join(dir, 'findings.json'), JSON.stringify({ status, missing, pages, findings: unique }, null, 2))
console.log(lines.join('\n'))
