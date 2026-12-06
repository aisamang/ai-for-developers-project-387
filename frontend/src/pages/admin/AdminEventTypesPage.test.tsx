import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { adminEventTypesApiCreate, eventTypesApiList } from '../../api'
import AdminEventTypesPage from './AdminEventTypesPage'

vi.mock('../../api', () => ({
  eventTypesApiList: vi.fn(),
  adminEventTypesApiCreate: vi.fn(),
}))

const listMock = vi.mocked(eventTypesApiList)
const createMock = vi.mocked(adminEventTypesApiCreate)

function renderPage() {
  render(
    <MantineProvider>
      <MemoryRouter>
        <AdminEventTypesPage />
      </MemoryRouter>
    </MantineProvider>,
  )
}

const short = { id: 'short', title: 'Короткий звонок', description: 'Быстрый вопрос', durationMinutes: 15 }

beforeEach(() => {
  listMock.mockReset()
  createMock.mockReset()
  listMock.mockResolvedValue({ data: [short] } as never)
})

test('lists existing event types', async () => {
  renderPage()
  expect(await screen.findByText('Короткий звонок')).toBeTruthy()
  expect(screen.getByText('15 мин')).toBeTruthy()
})

test('shows empty state and error with retry', async () => {
  listMock.mockResolvedValueOnce({ data: [] } as never)
  renderPage()
  expect(await screen.findByText('Типов встреч пока нет')).toBeTruthy()
})

test('shows error when the list fails to load', async () => {
  listMock.mockRejectedValueOnce(new Error('network'))
  renderPage()
  expect(await screen.findByText('Не удалось загрузить список типов встреч')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Повторить' }))
  expect(await screen.findByText('Короткий звонок')).toBeTruthy()
})

test('creates an event type through the SDK and adds it to the list', async () => {
  createMock.mockResolvedValue({
    data: { id: 'intro', title: 'Знакомство', durationMinutes: 30 },
  } as never)
  renderPage()
  await screen.findByText('Короткий звонок')

  await userEvent.type(screen.getByLabelText('Идентификатор (слаг)'), 'intro')
  await userEvent.type(screen.getByLabelText('Название'), 'Знакомство')
  await userEvent.click(screen.getByRole('radio', { name: '30 минут' }))
  await userEvent.click(screen.getByRole('button', { name: 'Создать' }))

  expect(createMock).toHaveBeenCalledWith({
    body: { id: 'intro', title: 'Знакомство', durationMinutes: 30 },
  })
  expect(await screen.findByText('Знакомство')).toBeTruthy()
  expect((screen.getByLabelText('Название') as HTMLInputElement).value).toBe('')
})

test('shows field errors from a 400 response', async () => {
  createMock.mockResolvedValue({
    error: {
      code: 'validation_error',
      message: 'Проверьте правильность заполнения полей',
      fields: { id: 'Допустимы строчные латинские буквы', title: 'Обязательное поле' },
    },
    response: { status: 400 },
  } as never)
  renderPage()
  await screen.findByText('Короткий звонок')
  await userEvent.type(screen.getByLabelText('Идентификатор (слаг)'), 'Bad Slug')
  await userEvent.click(screen.getByRole('button', { name: 'Создать' }))

  expect(await screen.findByText('Допустимы строчные латинские буквы')).toBeTruthy()
  expect(screen.getByText('Обязательное поле')).toBeTruthy()
})

test('shows a conflict message at the id field on 409', async () => {
  createMock.mockResolvedValue({
    error: { code: 'event_type_exists', message: 'Тип встречи с таким id уже существует' },
    response: { status: 409 },
  } as never)
  renderPage()
  await screen.findByText('Короткий звонок')
  await userEvent.type(screen.getByLabelText('Идентификатор (слаг)'), 'short')
  await userEvent.type(screen.getByLabelText('Название'), 'Дубль')
  await userEvent.click(screen.getByRole('button', { name: 'Создать' }))

  expect(await screen.findByText('Тип встречи с таким id уже существует')).toBeTruthy()
})
