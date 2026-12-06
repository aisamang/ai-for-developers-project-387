import { Alert, Button, Card, Group, List, Loader, Stack, Text, Title } from '@mantine/core'
import { useEffect, useState } from 'react'
import { adminBookingsApiList } from '../../api'
import type { Booking } from '../../api'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; bookings: Booking[] }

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

  useEffect(() => {
    let cancelled = false
    adminBookingsApiList()
      .then(({ data }) => {
        if (!cancelled) setState(data ? { status: 'ready', bookings: data } : { status: 'error' })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = () => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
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
        <Alert color="red" title="Не удалось загрузить записи">
          <Button onClick={reload}>Повторить</Button>
        </Alert>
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
                </Stack>
              </Card>
            </List.Item>
          ))}
        </List>
      )}
    </section>
  )
}
