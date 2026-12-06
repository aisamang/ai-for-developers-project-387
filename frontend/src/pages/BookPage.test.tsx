import { MantineProvider } from '@mantine/core'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { bookingsApiCreate, eventTypeApiGet, eventTypeApiSlots } from '../api'
import BookPage from './BookPage'

vi.mock('../api', () => ({
  bookingsApiCreate: vi.fn(),
  eventTypeApiGet: vi.fn(),
  eventTypeApiSlots: vi.fn(),
}))

const getMock = vi.mocked(eventTypeApiGet)
const slotsMock = vi.mocked(eventTypeApiSlots)
const createMock = vi.mocked(bookingsApiCreate)

const eventType = { id: 'short', title: 'Короткий звонок', durationMinutes: 15 }

function renderPage() {
  render(
    <MantineProvider>
      <MemoryRouter initialEntries={['/book/short']}>
        <Routes>
          <Route path="/book/:id" element={<BookPage />} />
          <Route path="/book/:id/confirmed" element={<div>Страница подтверждения</div>} />
        </Routes>
      </MemoryRouter>
    </MantineProvider>,
  )
}

beforeEach(() => {
  vi.stubEnv('TZ', 'Asia/Yekaterinburg') // UTC+5, Moscow is UTC+3
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-30T05:00:00Z'))
  getMock.mockReset()
  slotsMock.mockReset()
  createMock.mockReset()
  getMock.mockResolvedValue({ data: eventType } as never)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

test('shows loading indicator while data is loading', () => {
  slotsMock.mockReturnValue(new Promise(() => {}) as never)
  renderPage()
  expect(screen.getByText('Загрузка…')).toBeTruthy()
})

test('lists days from the slots response and disables days without slots in between', async () => {
  slotsMock.mockResolvedValue({
    data: [
      { startsAt: '2026-12-02T06:00:00Z', endsAt: '2026-12-02T06:15:00Z' },
      { startsAt: '2026-12-05T06:00:00Z', endsAt: '2026-12-05T06:15:00Z' },
    ],
  } as never)
  renderPage()
  expect(await screen.findByText('Короткий звонок')).toBeTruthy()

  const days = screen.getAllByRole('button', { name: /^\d{1,2} / })
  expect(days).toHaveLength(4)
  const enabled = days.filter((d) => !(d as HTMLButtonElement).disabled)
  expect(enabled.map((d) => d.textContent)).toEqual([expect.stringContaining('2 дек'), expect.stringContaining('5 дек')])
  expect(screen.getByText(/по московскому времени/)).toBeTruthy()
})

test('shows times of the selected day in the browser time zone with its label', async () => {
  slotsMock.mockResolvedValue({
    data: [
      // 09:00 and 09:15 MSK = 11:00 and 11:15 in Yekaterinburg
      { startsAt: '2026-12-02T06:00:00Z', endsAt: '2026-12-02T06:15:00Z' },
      { startsAt: '2026-12-02T06:15:00Z', endsAt: '2026-12-02T06:30:00Z' },
      { startsAt: '2026-12-03T06:00:00Z', endsAt: '2026-12-03T06:15:00Z' },
    ],
  } as never)
  renderPage()
  await screen.findByText('Короткий звонок')

  await userEvent.click(screen.getByRole('button', { name: /^2 дек/ }))
  const times = screen.getByTestId('times')
  expect(within(times).getByText('11:00')).toBeTruthy()
  expect(within(times).getByText('11:15')).toBeTruthy()
  expect(within(times).queryAllByText(/^\d\d:\d\d$/)).toHaveLength(2)
  expect(screen.getByText(/Asia\/Yekaterinburg/)).toBeTruthy()
})

test('groups slots by day in the owner time zone, not the browser one', async () => {
  // 23:30 MSK on 2 Dec is 2 Dec 21:30Z; in UTC+5 it is already 3 Dec 02:30
  slotsMock.mockResolvedValue({
    data: [{ startsAt: '2026-12-02T20:30:00Z', endsAt: '2026-12-02T20:45:00Z' }],
  } as never)
  renderPage()
  await screen.findByText('Короткий звонок')
  const enabled = screen
    .getAllByRole('button', { name: /^\d{1,2} / })
    .filter((d) => !(d as HTMLButtonElement).disabled)
  expect(enabled[0].textContent).toContain('2 дек')
})

test('shows the empty state when there are no slots in the window', async () => {
  slotsMock.mockResolvedValue({ data: [] } as never)
  renderPage()
  expect(await screen.findByText('Нет свободного времени в ближайшие 14 дней')).toBeTruthy()
})

test('shows an error and retries', async () => {
  slotsMock.mockResolvedValueOnce({ error: {} } as never)
  renderPage()
  expect(await screen.findByText('Не удалось загрузить свободное время')).toBeTruthy()

  slotsMock.mockResolvedValueOnce({ data: [] } as never)
  await userEvent.click(screen.getByRole('button', { name: 'Повторить' }))
  expect(await screen.findByText('Нет свободного времени в ближайшие 14 дней')).toBeTruthy()
})

test('shows not found for an unknown event type', async () => {
  getMock.mockResolvedValue({ error: { code: 'not_found' }, response: { status: 404 } } as never)
  slotsMock.mockResolvedValue({ error: { code: 'not_found' }, response: { status: 404 } } as never)
  renderPage()
  expect(await screen.findByText('Тип встречи не найден')).toBeTruthy()
})
