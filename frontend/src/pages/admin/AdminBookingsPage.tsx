import { Alert, Button, Card, Group, List, Loader, Modal, Stack, Text, Title } from '@mantine/core'
import { useEffect, useRef, useState } from 'react'
import { adminBookingsApiCancel, adminBookingsApiList } from '../../api'
import type { Booking } from '../../api'

type State =
  | { status: 'loading' }
  | { status: 'error'; message?: string }
  | { status: 'ready'; bookings: Booking[]; message?: string }

const dateTimeFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export default function AdminBookingsPage() {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const notice = useRef<string | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    adminBookingsApiList()
      .then(({ data }) => {
        if (!cancelled) {
          setState(data ? { status: 'ready', bookings: data, message: notice.current } : { status: 'error', message: 'Не удалось загрузить записи' })
          notice.current = undefined
        }
      })
      .catch(() => {
        if (!cancelled) {
          notice.current = undefined
          setState({ status: 'error', message: 'Не удалось загрузить записи' })
        }
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = () => {
    setState({ status: 'loading' })
    setPendingId(null)
    setCancelling(false)
    setAttempt((n) => n + 1)
  }

  const confirmCancel = async () => {
    if (!pendingId) return
    setCancelling(true)
    let message: string | undefined
    try {
      const { error, response } = await adminBookingsApiCancel({ path: { id: pendingId } })
      if (error || response?.status !== 204) {
        message =
          response?.status === 404
            ? 'Запись уже отменена или не найдена'
            : response?.status === 409
              ? 'Эту запись уже нельзя отменить'
              : 'Не удалось отменить запись'
      }
    } catch {
      message = 'Не удалось отменить запись'
    }
    setPendingId(null)
    setCancelling(false)
    notice.current = message
    reload()
  }

  return (
    <section>
      <Title order={1} mb="md">
        Предстоящие записи
      </Title>
      {state.status === 'loading' && (
        <Group>
          <Loader size="sm" />
          <Text>Загрузка…</Text>
        </Group>
      )}
      {state.status === 'error' && (
        <Alert color="red" title={state.message ?? 'Не удалось загрузить записи'}>
          <Button onClick={() => reload()}>Повторить</Button>
        </Alert>
      )}
      {state.status === 'ready' && state.message && (
        <Alert color="red" mb="md" title={state.message} />
      )}
      {state.status === 'ready' && state.bookings.length === 0 && (
        <Text>Предстоящих записей пока нет</Text>
      )}
      {state.status === 'ready' && state.bookings.length > 0 && (
        <List listStyleType="none" withPadding={false}>
          {state.bookings.map((booking) => (
            <List.Item key={booking.id} mb="sm">
              <Card withBorder>
                <Stack gap={2}>
                  <Title order={3}>{booking.eventType.title}</Title>
                  <Text>{dateTimeFormat.format(new Date(booking.startsAt))}</Text>
                  <Text>{booking.guestName}</Text>
                  <Text c="dimmed">{booking.guestEmail}</Text>
                  {booking.comment && <Text>{booking.comment}</Text>}
                  {new Date(booking.startsAt).getTime() > Date.now() && (
                    <Group>
                      <Button variant="light" color="red" onClick={() => setPendingId(booking.id)}>
                        Отменить
                      </Button>
                    </Group>
                  )}
                </Stack>
              </Card>
            </List.Item>
          ))}
        </List>
      )}
      <Modal opened={pendingId !== null} onClose={() => !cancelling && setPendingId(null)} title="Отменить запись?">
        <Group justify="flex-end">
          <Button variant="default" onClick={() => setPendingId(null)} disabled={cancelling}>
            Оставить
          </Button>
          <Button color="red" onClick={() => void confirmCancel()} loading={cancelling}>
            Отменить запись
          </Button>
        </Group>
      </Modal>
    </section>
  )
}
