import { MantineProvider } from '@mantine/core'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { adminBookingsApiList } from '../../api'
import AdminBookingsPage from './AdminBookingsPage'

vi.mock('../../api', () => ({
  adminBookingsApiList: vi.fn(),
}))

const listMock = vi.mocked(adminBookingsApiList)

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
  listMock.mockResolvedValue({ data: bookings } as never)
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
