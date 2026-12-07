import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

// Браузерное «сейчас» совпадает с фиксированным временем сервера (см. playwright.config.ts).
const NOW = new Date('2026-12-07T07:00:00Z')

async function newGuest(browser: Browser): Promise<Page> {
  const context = await browser.newContext()
  await context.clock.setFixedTime(NOW)
  return context.newPage()
}

const timeButtons = (page: Page) => page.getByRole('button', { name: /^\d{2}:\d{2}$/ })

test('Гость записывается на слот, Владелец видит Запись', async ({ browser }) => {
  const guest = await newGuest(browser)
  await guest.goto('/')
  await guest.getByRole('link', { name: 'Записаться' }).click()
  await guest.getByRole('link', { name: /Короткий звонок/ }).click()

  const firstSlot = timeButtons(guest).first()
  const time = (await firstSlot.textContent())!
  await firstSlot.click()
  await guest.getByLabel('Имя').fill('Анна Гость')
  await guest.getByLabel('Email').fill('anna@example.com')
  await guest.getByRole('button', { name: 'Записаться' }).click()

  await expect(guest.getByRole('heading', { name: 'Вы записаны' })).toBeVisible()
  await expect(guest.getByRole('heading', { name: 'Короткий звонок' })).toBeVisible()
  await expect(guest.getByText('Имя: Анна Гость')).toBeVisible()

  const owner = await newGuest(browser)
  await owner.goto('/admin')
  const booking = owner.getByRole('listitem').filter({ hasText: 'anna@example.com' })
  await expect(booking).toHaveCount(1)
  await expect(booking.getByRole('heading', { name: 'Короткий звонок' })).toBeVisible()
  await expect(booking).toContainText('7 декабря 2026')
  await expect(booking).toContainText(time)
  await expect(booking).toContainText('Анна Гость')
})

test('Второй Гость на тот же слот видит сообщение о конфликте', async ({ browser }) => {
  const first = await newGuest(browser)
  const second = await newGuest(browser)

  // Последний слот дня: не пересекается со слотом первого сценария.
  for (const [page, name, email] of [
    [first, 'Первый Гость', 'first@example.com'],
    [second, 'Второй Гость', 'second@example.com'],
  ] as const) {
    await page.goto('/book')
    await page.getByRole('link', { name: /Длинный звонок/ }).click()
    await timeButtons(page).last().click()
    await page.getByLabel('Имя').fill(name)
    await page.getByLabel('Email').fill(email)
  }

  await first.getByRole('button', { name: 'Записаться' }).click()
  await expect(first.getByRole('heading', { name: 'Вы записаны' })).toBeVisible()

  await second.getByRole('button', { name: 'Записаться' }).click()
  await expect(second.getByText('Это время уже занято, выберите другое')).toBeVisible()
  await expect(second.getByRole('heading', { name: 'Вы записаны' })).toBeHidden()
})

test('Владелец отменяет Запись, слот снова свободен для нового Гостя', async ({ browser }) => {
  const guest = await newGuest(browser)
  await guest.goto('/book')
  await guest.getByRole('link', { name: /Короткий звонок/ }).click()

  const slot = timeButtons(guest).nth(1)
  const time = (await slot.textContent())!
  await slot.click()
  await guest.getByLabel('Имя').fill('Гость Отмена')
  await guest.getByLabel('Email').fill('cancel@example.com')
  await guest.getByRole('button', { name: 'Записаться' }).click()
  await expect(guest.getByRole('heading', { name: 'Вы записаны' })).toBeVisible()

  const owner = await newGuest(browser)
  await owner.goto('/admin')
  const booking = owner.getByRole('listitem').filter({ hasText: 'cancel@example.com' })
  await expect(booking).toHaveCount(1)
  await booking.getByRole('button', { name: 'Отменить' }).click()
  await owner.getByRole('button', { name: 'Отменить запись' }).click()
  await expect(booking).toHaveCount(0)

  const nextGuest = await newGuest(browser)
  await nextGuest.goto('/book')
  await nextGuest.getByRole('link', { name: /Короткий звонок/ }).click()
  const freed = nextGuest.getByRole('button', { name: time, exact: true })
  await expect(freed).toBeVisible()
  await freed.click()
  await nextGuest.getByLabel('Имя').fill('Новый Гость')
  await nextGuest.getByLabel('Email').fill('new@example.com')
  await nextGuest.getByRole('button', { name: 'Записаться' }).click()
  await expect(nextGuest.getByRole('heading', { name: 'Вы записаны' })).toBeVisible()
})
