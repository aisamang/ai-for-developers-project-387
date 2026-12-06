import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { eventTypesApiList } from '../api'
import CatalogPage from './CatalogPage'

vi.mock('../api', () => ({ eventTypesApiList: vi.fn() }))

const listMock = vi.mocked(eventTypesApiList)

function renderPage() {
  render(
    <MantineProvider>
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    </MantineProvider>,
  )
}

beforeEach(() => {
  listMock.mockReset()
})

test('shows loading indicator while the catalog is loading', () => {
  listMock.mockReturnValue(new Promise(() => {}) as never)
  renderPage()
  expect(screen.getByText('Загрузка…')).toBeTruthy()
})

test('shows title, description and duration of each event type', async () => {
  listMock.mockResolvedValue({
    data: [
      { id: 'short', title: 'Короткий звонок', description: 'Быстрый вопрос', durationMinutes: 15 },
      { id: 'long', title: 'Длинный звонок', durationMinutes: 30 },
    ],
  } as never)
  renderPage()
  expect(await screen.findByText('Короткий звонок')).toBeTruthy()
  expect(screen.getByText('Быстрый вопрос')).toBeTruthy()
  expect(screen.getByText('15 мин')).toBeTruthy()
  expect(screen.getByText('Длинный звонок')).toBeTruthy()
  expect(screen.getByText('30 мин')).toBeTruthy()
})

test('shows empty state when there are no event types', async () => {
  listMock.mockResolvedValue({ data: [] } as never)
  renderPage()
  expect(await screen.findByText('Пока нет доступных встреч')).toBeTruthy()
})

test('shows error and retries on "Повторить"', async () => {
  listMock.mockResolvedValueOnce({ error: {} } as never)
  renderPage()
  expect(await screen.findByText('Не удалось загрузить список встреч')).toBeTruthy()

  listMock.mockResolvedValueOnce({
    data: [{ id: 'short', title: 'Короткий звонок', durationMinutes: 15 }],
  } as never)
  await userEvent.click(screen.getByRole('button', { name: 'Повторить' }))
  expect(await screen.findByText('Короткий звонок')).toBeTruthy()
})

test('shows error when the request is rejected', async () => {
  listMock.mockRejectedValueOnce(new Error('network'))
  renderPage()
  expect(await screen.findByText('Не удалось загрузить список встреч')).toBeTruthy()
})
