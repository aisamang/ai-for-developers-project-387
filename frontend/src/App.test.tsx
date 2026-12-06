import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import App from './App'

vi.mock('./api', () => ({
  eventTypesApiList: () => Promise.resolve({ data: [] }),
}))

function renderAt(path: string) {
  render(
    <MantineProvider>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </MantineProvider>,
  )
}

test('home page shows the title and leads to the catalog', async () => {
  renderAt('/')
  expect(screen.getByText('Календарь звонков')).toBeTruthy()
  await userEvent.click(screen.getByRole('link', { name: 'Записаться' }))
  expect(await screen.findByText('Пока нет доступных встреч')).toBeTruthy()
})

test('home page explains how booking works in three steps with both durations', () => {
  renderAt('/')
  expect(screen.getByRole('heading', { name: 'Как это работает' })).toBeTruthy()
  expect(screen.getAllByRole('listitem')).toHaveLength(3)
  expect(screen.getByText(/15 и 30 минут/)).toBeTruthy()
})

test('unknown address shows the not-found page with a link home', async () => {
  renderAt('/nowhere')
  expect(screen.getByRole('heading', { name: 'Страница не найдена' })).toBeTruthy()
  await userEvent.click(screen.getByRole('link', { name: 'На главную' }))
  expect(screen.getByText('Календарь звонков')).toBeTruthy()
})
