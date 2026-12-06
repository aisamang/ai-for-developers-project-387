import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import App from '../../App'

vi.mock('../../api', () => ({
  eventTypesApiList: () => Promise.resolve({ data: [] }),
  adminEventTypesApiCreate: vi.fn(),
  adminBookingsApiList: () => Promise.resolve({ data: [] }),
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

test('admin menu has "Записи" and "Типы встреч" and navigates to event types', async () => {
  renderAt('/admin')
  expect(screen.getByRole('link', { name: 'Записи' })).toBeTruthy()
  await userEvent.click(screen.getByRole('link', { name: 'Типы встреч' }))
  expect(await screen.findByText('Типов встреч пока нет')).toBeTruthy()
})

test('public pages have no links to the admin area', async () => {
  for (const path of ['/', '/book']) {
    const { unmount } = render(
      <MantineProvider>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </MantineProvider>,
    )
    await screen.findAllByRole('link').catch(() => [])
    for (const link of screen.queryAllByRole('link')) {
      expect(link.getAttribute('href') ?? '').not.toContain('/admin')
    }
    unmount()
  }
})
