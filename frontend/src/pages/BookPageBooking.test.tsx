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

const twoSlots = {
  data: [
    // 09:00 and 09:15 MSK on 2 Dec = 11:00 and 11:15 in Yekaterinburg
    { startsAt: '2026-12-02T06:00:00Z', endsAt: '2026-12-02T06:15:00Z' },
    { startsAt: '2026-12-02T06:15:00Z', endsAt: '2026-12-02T06:30:00Z' },
  ],
}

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
  vi.stubEnv('TZ', 'Asia/Yekaterinburg')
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

async function pickTime() {
  await screen.findByText('Короткий звонок')
  await userEvent.click(screen.getByRole('button', { name: /^2 дек/ }))
  await userEvent.click(within(screen.getByTestId('times')).getByText('11:15'))
}

async function fillAndSubmit() {
  await pickTime()
  await userEvent.type(screen.getByLabelText(/^Имя/), 'Анна')
  await userEvent.type(screen.getByLabelText(/^Email/), 'anna@example.com')
  await userEvent.type(screen.getByLabelText('Комментарий'), 'Привет')
  await userEvent.click(screen.getByRole('button', { name: 'Записаться' }))
}

function submitButton() {
  return screen.getByRole('button', { name: 'Записаться' }) as HTMLButtonElement
}

test('submits the booking through the SDK and goes to the confirmation page', async () => {
  slotsMock.mockResolvedValue(twoSlots as never)
  createMock.mockResolvedValue({
    data: { id: '1', eventType, startsAt: '2026-12-02T06:15:00Z' },
  } as never)
  renderPage()
  await fillAndSubmit()

  expect(await screen.findByText('Страница подтверждения')).toBeTruthy()
  expect(createMock).toHaveBeenCalledWith({
    body: {
      eventTypeId: 'short',
      startsAt: '2026-12-02T06:15:00Z',
      guestName: 'Анна',
      guestEmail: 'anna@example.com',
      comment: 'Привет',
    },
  })
})

test('disables the submit button while the request is running', async () => {
  slotsMock.mockResolvedValue(twoSlots as never)
  createMock.mockReturnValue(new Promise(() => {}) as never)
  renderPage()
  await fillAndSubmit()
  expect(submitButton().disabled).toBe(true)
  expect(createMock).toHaveBeenCalledTimes(1)
})

test('on conflict shows the message, keeps the form data and refetches slots', async () => {
  slotsMock.mockResolvedValueOnce(twoSlots as never)
  createMock.mockResolvedValue({
    error: { code: 'slot_taken', message: 'Это время уже занято, выберите другое' },
    response: { status: 409 },
  } as never)
  renderPage()
  await pickTime()
  await userEvent.type(screen.getByLabelText(/^Имя/), 'Анна')
  await userEvent.type(screen.getByLabelText(/^Email/), 'anna@example.com')
  slotsMock.mockResolvedValueOnce({ data: [twoSlots.data[0]] } as never)
  await userEvent.click(submitButton())

  expect(await screen.findByText('Это время уже занято, выберите другое')).toBeTruthy()
  expect((screen.getByLabelText(/^Имя/) as HTMLInputElement).value).toBe('Анна')
  expect((screen.getByLabelText(/^Email/) as HTMLInputElement).value).toBe('anna@example.com')
  expect(slotsMock).toHaveBeenCalledTimes(2)
  const times = screen.getByTestId('times')
  expect(within(times).queryByText('11:15')).toBeNull()
  expect(within(times).getByText('11:00')).toBeTruthy()
  expect(submitButton().disabled).toBe(true)
})

test('shows per-field errors from the server', async () => {
  slotsMock.mockResolvedValue(twoSlots as never)
  createMock.mockResolvedValue({
    error: {
      code: 'validation_error',
      message: 'Проверьте правильность заполнения полей',
      fields: { guestEmail: 'Введите корректный email' },
    },
    response: { status: 400 },
  } as never)
  renderPage()
  await fillAndSubmit()
  expect(await screen.findByText('Введите корректный email')).toBeTruthy()
})

test('shows a generic error when the request fails and re-enables the button', async () => {
  slotsMock.mockResolvedValue(twoSlots as never)
  createMock.mockRejectedValue(new Error('network'))
  renderPage()
  await fillAndSubmit()
  expect(await screen.findByText('Не удалось записаться, попробуйте ещё раз')).toBeTruthy()
  expect(submitButton().disabled).toBe(false)
})

test('on conflict the message stays even when the slots refresh fails', async () => {
  slotsMock.mockResolvedValueOnce(twoSlots as never)
  createMock.mockResolvedValue({
    error: { code: 'slot_taken', message: 'Это время уже занято, выберите другое' },
    response: { status: 409 },
  } as never)
  renderPage()
  await pickTime()
  await userEvent.type(screen.getByLabelText(/^Имя/), 'Анна')
  await userEvent.type(screen.getByLabelText(/^Email/), 'anna@example.com')
  slotsMock.mockRejectedValueOnce(new Error('network'))
  await userEvent.click(submitButton())

  expect(await screen.findByText('Это время уже занято, выберите другое')).toBeTruthy()
  expect(screen.queryByText('Не удалось записаться, попробуйте ещё раз')).toBeNull()
})

test('on a 400 shows every field error, clears a stale start and refetches slots', async () => {
  slotsMock.mockResolvedValueOnce(twoSlots as never)
  createMock.mockResolvedValue({
    error: {
      code: 'validation_error',
      message: 'Проверьте правильность заполнения полей',
      fields: {
        startsAt: 'Это время недоступно для записи',
        eventTypeId: 'Обязательное поле',
        guestEmail: 'Введите корректный email',
      },
    },
    response: { status: 400 },
  } as never)
  renderPage()
  await pickTime()
  await userEvent.type(screen.getByLabelText(/^Имя/), 'Анна')
  await userEvent.type(screen.getByLabelText(/^Email/), 'anna@example.com')
  slotsMock.mockResolvedValueOnce({ data: [twoSlots.data[0]] } as never)
  await userEvent.click(submitButton())

  expect(await screen.findByText(/Это время недоступно для записи/)).toBeTruthy()
  expect(screen.getByText(/Обязательное поле/)).toBeTruthy()
  expect(screen.getByText('Введите корректный email')).toBeTruthy()
  expect(slotsMock).toHaveBeenCalledTimes(2)
  expect(within(screen.getByTestId('times')).queryByText('11:15')).toBeNull()
  expect(submitButton().disabled).toBe(true)
})

test('changing the day clears the picked time and waits for a new choice', async () => {
  slotsMock.mockResolvedValue({
    data: [
      ...twoSlots.data,
      { startsAt: '2026-12-03T06:00:00Z', endsAt: '2026-12-03T06:15:00Z' },
    ],
  } as never)
  renderPage()
  await pickTime()
  expect(submitButton().disabled).toBe(false)

  await userEvent.click(screen.getByRole('button', { name: /^3 дек/ }))
  expect(submitButton().disabled).toBe(true)
  await userEvent.type(screen.getByLabelText(/^Имя/), 'Анна')
  await userEvent.type(screen.getByLabelText(/^Email/), 'anna@example.com')
  await userEvent.click(submitButton())
  expect(createMock).not.toHaveBeenCalled()
})

test('on conflict over the last free slot the message stays after the form disappears', async () => {
  slotsMock.mockResolvedValueOnce({ data: [twoSlots.data[1]] } as never)
  createMock.mockResolvedValue({
    error: { code: 'slot_taken', message: 'Это время уже занято, выберите другое' },
    response: { status: 409 },
  } as never)
  renderPage()
  await pickTime()
  await userEvent.type(screen.getByLabelText(/^Имя/), 'Анна')
  await userEvent.type(screen.getByLabelText(/^Email/), 'anna@example.com')
  slotsMock.mockResolvedValueOnce({ data: [] } as never)
  await userEvent.click(submitButton())

  expect(await screen.findByText('Это время уже занято, выберите другое')).toBeTruthy()
  expect(screen.getByText(/Нет свободного времени/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Записаться' })).toBeNull()
})
