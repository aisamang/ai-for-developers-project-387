import { Anchor, Container, Stack, Text, Title } from '@mantine/core'
import { Link, Navigate, useLocation } from 'react-router'
import type { Booking } from '../api'

const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })

const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export default function BookConfirmedPage() {
  const state = useLocation().state as { booking?: Booking } | null
  const booking = state?.booking
  if (!booking) return <Navigate to="/book" replace />

  const start = new Date(booking.startsAt)
  return (
    <Container py="xl">
      <Stack>
        <Title order={1}>Вы записаны</Title>
        <Title order={2}>{booking.eventType.title}</Title>
        <Text>
          {dateFormat.format(start)}, {timeFormat.format(start)}
        </Text>
        <Text c="dimmed">Время указано в вашем часовом поясе: {browserTimeZone()}</Text>
        <Text>Имя: {booking.guestName}</Text>
        <Anchor component={Link} to="/book">
          Записаться ещё
        </Anchor>
      </Stack>
    </Container>
  )
}
