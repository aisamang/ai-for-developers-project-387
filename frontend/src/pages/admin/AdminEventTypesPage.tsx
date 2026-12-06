import {
  Alert,
  Button,
  Card,
  Group,
  Loader,
  Radio,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core'
import { useEffect, useState } from 'react'
import { adminEventTypesApiCreate, eventTypesApiList } from '../../api'
import type { DurationMinutes, EventType } from '../../api'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; eventTypes: EventType[] }

const GENERIC_ERROR = 'Не удалось создать тип встречи. Попробуйте ещё раз'

export default function AdminEventTypesPage() {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  const [id, setId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [duration, setDuration] = useState<'15' | '30'>('15')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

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

  const reload = () => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }

  const submit = async (event: React.SyntheticEvent) => {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setFieldErrors({})
    setFormError(null)
    try {
      const { data, error, response } = await adminEventTypesApiCreate({
        body: {
          id,
          title,
          ...(description ? { description } : {}),
          durationMinutes: Number(duration) as DurationMinutes,
        },
      })
      if (data) {
        setState((prev) =>
          prev.status === 'ready'
            ? {
                status: 'ready',
                eventTypes: [...prev.eventTypes, data].sort((a, b) => a.id.localeCompare(b.id)),
              }
            : prev,
        )
        setId('')
        setTitle('')
        setDescription('')
        setDuration('15')
      } else if (response?.status === 409 && error) {
        setFieldErrors({ id: error.message })
      } else if (response?.status === 400 && error) {
        setFieldErrors(error.fields ?? {})
        if (!error.fields) setFormError(error.message)
      } else {
        setFormError(GENERIC_ERROR)
      }
    } catch {
      setFormError(GENERIC_ERROR)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Stack gap="xl">
      <section>
        <Title order={1} mb="md">
          Типы встреч
        </Title>
        {state.status === 'loading' && (
          <Group>
            <Loader size="sm" />
            <Text>Загрузка…</Text>
          </Group>
        )}
        {state.status === 'error' && (
          <Alert color="red" title="Не удалось загрузить список типов встреч">
            <Button onClick={reload}>Повторить</Button>
          </Alert>
        )}
        {state.status === 'ready' && state.eventTypes.length === 0 && (
          <Text>Типов встреч пока нет</Text>
        )}
        {state.status === 'ready' && state.eventTypes.length > 0 && (
          <Stack>
            {state.eventTypes.map((eventType) => (
              <Card key={eventType.id} withBorder>
                <Title order={3}>{eventType.title}</Title>
                <Text c="dimmed">{eventType.id}</Text>
                {eventType.description && <Text>{eventType.description}</Text>}
                <Text c="dimmed">{eventType.durationMinutes} мин</Text>
              </Card>
            ))}
          </Stack>
        )}
      </section>

      <section>
        <Title order={2} mb="md">
          Новый тип встречи
        </Title>
        <form onSubmit={submit} noValidate>
          <Stack>
            <TextInput
              label="Идентификатор (слаг)"
              description="Строчные латинские буквы, цифры и дефисы, например intro-call"
              value={id}
              onChange={(e) => setId(e.currentTarget.value)}
              error={fieldErrors.id}
            />
            <TextInput
              label="Название"
              value={title}
              onChange={(e) => setTitle(e.currentTarget.value)}
              error={fieldErrors.title}
            />
            <Textarea
              label="Описание"
              value={description}
              onChange={(e) => setDescription(e.currentTarget.value)}
              error={fieldErrors.description}
            />
            <Radio.Group
              label="Длительность"
              value={duration}
              onChange={(value) => setDuration(value as '15' | '30')}
              error={fieldErrors.durationMinutes}
            >
              <Group mt="xs">
                <Radio value="15" label="15 минут" />
                <Radio value="30" label="30 минут" />
              </Group>
            </Radio.Group>
            {formError && <Alert color="red">{formError}</Alert>}
            <Group>
              <Button type="submit" loading={submitting}>
                Создать
              </Button>
            </Group>
          </Stack>
        </form>
      </section>
    </Stack>
  )
}
