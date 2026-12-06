import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import BookConfirmedPage from './BookConfirmedPage'

const booking = {
  id: '1',
  eventTypeId: 'short',
  eventType: { id: 'short', title: 'Короткий звонок', durationMinutes: 15 },
  startsAt: '2026-12-02T06:15:00Z',
  endsAt: '2026-12-02T06:30:00Z',
  guestName: 'Анна',
  guestEmail: 'anna@example.com',
}

function renderAt(state: unknown) {
  render(
    <MantineProvider>
      <MemoryRouter initialEntries={[{ pathname: '/book/short/confirmed', state }]}>
        <Routes>
          <Route path="/book" element={<div>Каталог</div>} />
          <Route path="/book/:id/confirmed" element={<BookConfirmedPage />} />
        </Routes>
      </MemoryRouter>
    </MantineProvider>,
  )
}

beforeEach(() => {
  vi.stubEnv('TZ', 'Asia/Yekaterinburg')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

test('shows event type, date, time and guest name from router state', () => {
  renderAt({ booking })
  expect(screen.getByText('Короткий звонок')).toBeTruthy()
  expect(screen.getByText(/2 декабря/)).toBeTruthy()
  expect(screen.getByText(/11:15/)).toBeTruthy()
  expect(screen.getByText(/Анна/)).toBeTruthy()
  expect(screen.getByText(/Asia\/Yekaterinburg/)).toBeTruthy()
})

test('redirects to the catalog without router state', () => {
  renderAt(undefined)
  expect(screen.getByText('Каталог')).toBeTruthy()
})
