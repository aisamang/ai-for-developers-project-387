import { Alert, Button, Card, Container, Group, Loader, Stack, Text, Title } from '@mantine/core'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { eventTypesApiList } from '../api'
import type { EventType } from '../api'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; eventTypes: EventType[] }

export default function CatalogPage() {
  const [state, setState] = useState<State>({ status: 'loading' })

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    eventTypesApiList()
      .then(({ data }) => {
        if (!cancelled) setState(data ? { status: 'ready', eventTypes: data } : { status: 'error' })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const load = () => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }

  return (
    <Container py="xl">
      <Title order={1} mb="md">
        Выберите тип встречи
      </Title>
      {state.status === 'loading' && (
        <Group>
          <Loader size="sm" />
          <Text>Загрузка…</Text>
        </Group>
      )}
      {state.status === 'error' && (
        <Alert color="red" title="Не удалось загрузить список встреч">
          <Button onClick={load}>Повторить</Button>
        </Alert>
      )}
      {state.status === 'ready' && state.eventTypes.length === 0 && (
        <Text>Пока нет доступных встреч</Text>
      )}
      {state.status === 'ready' && state.eventTypes.length > 0 && (
        <Stack>
          {state.eventTypes.map((eventType) => (
            <Card key={eventType.id} withBorder component={Link} to={`/book/${eventType.id}`}>
              <Title order={3}>{eventType.title}</Title>
              {eventType.description && <Text>{eventType.description}</Text>}
              <Text c="dimmed">{eventType.durationMinutes} мин</Text>
            </Card>
          ))}
        </Stack>
      )}
    </Container>
  )
}
