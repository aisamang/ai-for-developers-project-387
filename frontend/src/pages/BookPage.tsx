import {
  Alert,
  Button,
  Container,
  Group,
  Loader,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { bookingsApiCreate, eventTypeApiGet, eventTypeApiSlots } from '../api'
import type { EventType, Slot } from '../api'
import { OWNER_ZONE_LABEL, WINDOW_DAYS, dayLabel, daysBetween, ownerDayKey } from '../calendar'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'not-found' }
  | { status: 'ready'; eventType: EventType; slots: Slot[] }

// Поля, у которых есть собственный input; остальные ошибки показываются общим сообщением.
const INPUT_FIELDS = ['guestName', 'guestEmail', 'comment']

const timeFormat = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })

export default function BookPage() {
  const { id = '' } = useParams()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [selectedStart, setSelectedStart] = useState<string | null>(null)
  const [form, setForm] = useState({ guestName: '', guestEmail: '', comment: '' })
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const navigate = useNavigate()
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const apply = (next: State) => {
      if (cancelled) return
      setState(next)
      if (next.status === 'ready') {
        const first = next.slots[0]
        setSelectedDay(first ? ownerDayKey(new Date(first.startsAt)) : null)
      }
    }
    Promise.all([eventTypeApiGet({ path: { id } }), eventTypeApiSlots({ path: { id } })])
      .then(([eventType, slots]) => {
        if (eventType.response?.status === 404 || slots.response?.status === 404) {
          apply({ status: 'not-found' })
        } else if (eventType.data && slots.data) {
          apply({ status: 'ready', eventType: eventType.data, slots: slots.data })
        } else {
          apply({ status: 'error' })
        }
      })
      .catch(() => apply({ status: 'error' }))
    return () => {
      cancelled = true
    }
  }, [id, attempt])

  const reload = () => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }

  // Ошибка обновления не должна затирать сообщение, ради которого оно вызвано.
  const refreshSlots = async () => {
    try {
      const fresh = (await eventTypeApiSlots({ path: { id } })).data
      if (!fresh || !mounted.current) return
      setState((prev) => (prev.status === 'ready' ? { ...prev, slots: fresh } : prev))
      setSelectedDay((day) =>
        day && fresh.some((slot) => ownerDayKey(new Date(slot.startsAt)) === day)
          ? day
          : fresh[0]
            ? ownerDayKey(new Date(fresh[0].startsAt))
            : null,
      )
    } catch {
      // оставляем прежний список; Гость может повторить попытку
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!selectedStart || submitting) return
    setSubmitting(true)
    setFormError(null)
    setFieldErrors({})
    try {
      const result = await bookingsApiCreate({
        body: {
          eventTypeId: id,
          startsAt: selectedStart,
          guestName: form.guestName,
          guestEmail: form.guestEmail,
          ...(form.comment ? { comment: form.comment } : {}),
        },
      })
      const status = result.response?.status
      if (result.data) {
        navigate(`/book/${id}/confirmed`, { state: { booking: result.data } })
        return
      }
      if (status === 409) {
        setFormError('Это время уже занято, выберите другое')
        setSelectedStart(null)
        await refreshSlots()
      } else if (status === 400) {
        const fields = result.error?.fields ?? {}
        const own: Record<string, string> = {}
        const general: string[] = []
        for (const [name, message] of Object.entries(fields)) {
          if (INPUT_FIELDS.includes(name)) own[name] = message
          else general.push(message)
        }
        setFieldErrors(own)
        setFormError(general.length > 0 ? general.join('. ') : (result.error?.message ?? null))
        if ('startsAt' in fields) {
          setSelectedStart(null)
          await refreshSlots()
        }
      } else {
        setFormError('Не удалось записаться, попробуйте ещё раз')
      }
    } catch {
      setFormError('Не удалось записаться, попробуйте ещё раз')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Container py="xl">
      {state.status === 'loading' && (
        <Group>
          <Loader size="sm" />
          <Text>Загрузка…</Text>
        </Group>
      )}
      {state.status === 'not-found' && <Alert color="red" title="Тип встречи не найден" />}
      {state.status === 'error' && (
        <Alert color="red" title="Не удалось загрузить свободное время">
          <Button onClick={reload}>Повторить</Button>
        </Alert>
      )}
      {state.status === 'ready' && (
        <Stack>
          <Title order={1}>{state.eventType.title}</Title>
          <Text c="dimmed">{state.eventType.durationMinutes} мин</Text>
          {formError && <Alert color="red">{formError}</Alert>}
          {state.slots.length === 0 ? (
            <Text>Нет свободного времени в ближайшие {WINDOW_DAYS} дней</Text>
          ) : (
            <Slots
              slots={state.slots}
              selectedDay={selectedDay}
              onSelect={(day) => {
                // Время прежнего дня не должно уйти в запись после смены дня.
                setSelectedDay(day)
                setSelectedStart(null)
              }}
              selectedStart={selectedStart}
              onPick={setSelectedStart}
            />
          )}
          {state.slots.length > 0 && (
            <form onSubmit={submit}>
              <Stack>
                <Title order={2}>Ваши данные</Title>
                <TextInput
                  label="Имя"
                  required
                  maxLength={100}
                  value={form.guestName}
                  error={fieldErrors.guestName}
                  onChange={(e) => setForm({ ...form, guestName: e.currentTarget.value })}
                />
                <TextInput
                  label="Email"
                  required
                  type="email"
                  value={form.guestEmail}
                  error={fieldErrors.guestEmail}
                  onChange={(e) => setForm({ ...form, guestEmail: e.currentTarget.value })}
                />
                <Textarea
                  label="Комментарий"
                  maxLength={500}
                  value={form.comment}
                  error={fieldErrors.comment}
                  onChange={(e) => setForm({ ...form, comment: e.currentTarget.value })}
                />
                <Button type="submit" disabled={!selectedStart || submitting}>
                  Записаться
                </Button>
              </Stack>
            </form>
          )}
        </Stack>
      )}
    </Container>
  )
}

function Slots({
  slots,
  selectedDay,
  onSelect,
  selectedStart,
  onPick,
}: {
  slots: Slot[]
  selectedDay: string | null
  onSelect: (day: string) => void
  selectedStart: string | null
  onPick: (startsAt: string) => void
}) {
  const slotsByDay = new Map<string, Slot[]>()
  for (const slot of slots) {
    const key = ownerDayKey(new Date(slot.startsAt))
    slotsByDay.set(key, [...(slotsByDay.get(key) ?? []), slot])
  }
  // Сервер отдаёт только свободные слоты, поэтому пустые дни показываем между первым и последним
  // днём со слотами; крайние пустые дни окна ответом не выражаются.
  const dayKeys = [...slotsByDay.keys()].sort()
  const days = daysBetween(dayKeys[0], dayKeys[dayKeys.length - 1]).slice(0, WINDOW_DAYS)
  const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const times = selectedDay ? (slotsByDay.get(selectedDay) ?? []) : []

  return (
    <>
      <Title order={2}>Выберите день</Title>
      <Text c="dimmed">Дни указаны {OWNER_ZONE_LABEL}</Text>
      <SimpleGrid cols={{ base: 2, sm: 4, md: 7 }}>
        {days.map((key) => {
          const { date, weekday } = dayLabel(key)
          return (
            <Button
              key={key}
              variant={key === selectedDay ? 'filled' : 'default'}
              disabled={!slotsByDay.has(key)}
              onClick={() => onSelect(key)}
            >
              {date} {weekday}
            </Button>
          )
        })}
      </SimpleGrid>
      {selectedDay && (
        <>
          <Title order={2}>Выберите время</Title>
          <Text c="dimmed">Время указано в вашем часовом поясе: {browserTimeZone}</Text>
          <Group data-testid="times">
            {times.map((slot) => (
              <Button
                key={slot.startsAt}
                variant={slot.startsAt === selectedStart ? 'filled' : 'light'}
                onClick={() => onPick(slot.startsAt)}
              >
                {timeFormat.format(new Date(slot.startsAt))}
              </Button>
            ))}
          </Group>
        </>
      )}
    </>
  )
}
