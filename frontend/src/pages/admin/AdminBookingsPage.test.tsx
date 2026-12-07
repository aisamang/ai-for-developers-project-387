import { MantineProvider } from '@mantine/core'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { adminBookingsApiCancel, adminBookingsApiList } from '../../api'
import AdminBookingsPage from './AdminBookingsPage'

vi.mock('../../api', () => ({
  adminBookingsApiList: vi.fn(),
  adminBookingsApiCancel: vi.fn(),
}))

const listMock = vi.mocked(adminBookingsApiList)
const cancelMock = vi.mocked(adminBookingsApiCancel)

function renderPage() {
  render(
    <MantineProvider>
      <AdminBookingsPage />
    </MantineProvider>,
  )
}

const short = { id: 'short', title: 'Короткий звонок', durationMinutes: 15 }
const long = { id: 'long', title: 'Длинный звонок', durationMinutes: 30 }

const bookings = [
  {
    id: 'b1',
    eventTypeId: 'short',
    eventType: short,
    startsAt: '2026-12-01T07:00:00Z',
    endsAt: '2026-12-01T07:15:00Z',
    guestName: 'Анна',
    guestEmail: 'anna@example.com',
    comment: 'Обсудим проект',
  },
  {
    id: 'b2',
    eventTypeId: 'long',
    eventType: long,
    startsAt: '2026-12-02T10:00:00Z',
    endsAt: '2026-12-02T10:30:00Z',
    guestName: 'Борис',
    guestEmail: 'boris@example.com',
  },
]

beforeEach(() => {
  listMock.mockReset()
  cancelMock.mockReset()
  listMock.mockResolvedValue({ data: bookings } as never)
  cancelMock.mockResolvedValue({ data: undefined, error: undefined, response: { status: 204 } } as never)
  vi.useRealTimers()
})

test('lists bookings in the given order with event type, date and time, guest name and email', async () => {
  renderPage()
  const rows = await screen.findAllByRole('listitem')
  expect(rows).toHaveLength(2)
  const first = within(rows[0])
  expect(first.getByText('Короткий звонок')).toBeTruthy()
  expect(first.getByText('Анна')).toBeTruthy()
  expect(first.getByText('anna@example.com')).toBeTruthy()
  expect(first.getByText('Обсудим проект')).toBeTruthy()
  const expected = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date('2026-12-01T07:00:00Z'))
  expect(first.getByText(expected)).toBeTruthy()
  expect(within(rows[1]).getByText('Длинный звонок')).toBeTruthy()
  expect(within(rows[1]).queryByText('Обсудим проект')).toBeNull()
})

test('shows empty state', async () => {
  listMock.mockResolvedValueOnce({ data: [] } as never)
  renderPage()
  expect(await screen.findByText('Предстоящих записей пока нет')).toBeTruthy()
})

test('shows loading state', () => {
  listMock.mockReturnValue(new Promise(() => {}) as never)
  renderPage()
  expect(screen.getByText('Загрузка…')).toBeTruthy()
})

test('shows error and retries', async () => {
  listMock.mockRejectedValueOnce(new Error('network'))
  renderPage()
  expect(await screen.findByText('Не удалось загрузить записи')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Повторить' }))
  expect(await screen.findByText('Короткий звонок')).toBeTruthy()
})

test('shows cancel button only for future bookings and opens confirmation', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T06:00:00Z') })
  renderPage()
  const rows = await screen.findAllByRole('listitem')
  expect(within(rows[0]).getByRole('button', { name: 'Отменить' })).toBeTruthy()
  expect(within(rows[1]).getByRole('button', { name: 'Отменить' })).toBeTruthy()

  await userEvent.click(within(rows[0]).getByRole('button', { name: 'Отменить' }))
  expect(await screen.findByText('Отменить запись?')).toBeTruthy()
  expect(cancelMock).not.toHaveBeenCalled()
})

test('hides cancel button for started booking', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T07:00:00Z') })
  renderPage()
  const rows = await screen.findAllByRole('listitem')
  expect(within(rows[0]).queryByRole('button', { name: 'Отменить' })).toBeNull()
  expect(within(rows[1]).getByRole('button', { name: 'Отменить' })).toBeTruthy()
})

test('dismiss in dialog does not call api and keeps list', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T06:00:00Z') })
  renderPage()
  const rows = await screen.findAllByRole('listitem')
  await userEvent.click(within(rows[0]).getByRole('button', { name: 'Отменить' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Оставить' }))
  expect(cancelMock).not.toHaveBeenCalled()
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
})

test('confirm cancels booking and removes row; last removal shows empty state', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T06:00:00Z') })
  listMock
    .mockResolvedValueOnce({ data: [bookings[0]] } as never)
    .mockResolvedValueOnce({ data: [] } as never)
  cancelMock.mockResolvedValueOnce({ data: undefined, error: undefined, response: { status: 204 } } as never)
  renderPage()
  const rows = await screen.findAllByRole('listitem')
  await userEvent.click(within(rows[0]).getByRole('button', { name: 'Отменить' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Отменить запись' }))
  expect(cancelMock).toHaveBeenCalledWith({ path: { id: 'b1' } })
  expect(await screen.findByText('Предстоящих записей пока нет')).toBeTruthy()
})

test('cancel conflict (409) shows message and reloads list', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T06:00:00Z') })
  listMock
    .mockResolvedValueOnce({ data: bookings } as never)
    .mockResolvedValueOnce({ data: [bookings[1]] } as never)
  cancelMock.mockResolvedValueOnce({
    data: undefined,
    error: { code: 'not_cancellable', message: 'Эту запись уже нельзя отменить' },
    response: { status: 409 },
  } as never)
  renderPage()
  const rows = await screen.findAllByRole('listitem')
  await userEvent.click(within(rows[0]).getByRole('button', { name: 'Отменить' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Отменить запись' }))
  expect(await screen.findByText('Эту запись уже нельзя отменить')).toBeTruthy()
  expect(await screen.findByText('Борис')).toBeTruthy()
  expect(screen.queryByText('Анна')).toBeNull()
})

test('cancel not found (404) shows message and reloads list', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T06:00:00Z') })
  listMock
    .mockResolvedValueOnce({ data: bookings } as never)
    .mockResolvedValueOnce({ data: [bookings[1]] } as never)
  cancelMock.mockResolvedValueOnce({
    data: undefined,
    error: { code: 'not_found', message: 'Запись не найдена' },
    response: { status: 404 },
  } as never)
  renderPage()
  const rows = await screen.findAllByRole('listitem')
  await userEvent.click(within(rows[0]).getByRole('button', { name: 'Отменить' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Отменить запись' }))
  expect(await screen.findByText('Запись уже отменена или не найдена')).toBeTruthy()
  expect(await screen.findByText('Борис')).toBeTruthy()
  expect(screen.queryByText('Анна')).toBeNull()
})

test('does not keep stale cancel error after a failed reload followed by a successful retry', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T06:00:00Z') })
  listMock
    .mockResolvedValueOnce({ data: bookings } as never)
    .mockRejectedValueOnce(new Error('reload'))
    .mockResolvedValueOnce({ data: [bookings[1]] } as never)
  cancelMock.mockResolvedValueOnce({
    data: undefined,
    error: { code: 'not_cancellable', message: 'Эту запись уже нельзя отменить' },
    response: { status: 409 },
  } as never)
  renderPage()
  const rows = await screen.findAllByRole('listitem')
  await userEvent.click(within(rows[0]).getByRole('button', { name: 'Отменить' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Отменить запись' }))
  expect(await screen.findByText('Не удалось загрузить записи')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Повторить' }))
  expect(await screen.findByText('Борис')).toBeTruthy()
  expect(screen.queryByText('Эту запись уже нельзя отменить')).toBeNull()
})
