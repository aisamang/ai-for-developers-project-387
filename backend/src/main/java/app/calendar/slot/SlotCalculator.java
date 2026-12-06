package app.calendar.slot;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** Вычисляет свободные Слоты по правилам модели слотов; ничего не хранит. */
public class SlotCalculator {

  private final CalendarProperties properties;
  private final Clock clock;
  private final BookedIntervals bookedIntervals;

  public SlotCalculator(
      CalendarProperties properties, Clock clock, BookedIntervals bookedIntervals) {
    this.properties = properties;
    this.clock = clock;
    this.bookedIntervals = bookedIntervals;
  }

  /** Свободные Слоты заданной длительности на всё окно записи, по времени. */
  public List<Slot> freeSlots(int durationMinutes) {
    Instant now = clock.instant();
    ZoneId zone = properties.timezone();
    LocalDate today = now.atZone(zone).toLocalDate();
    Instant windowStart = today.atStartOfDay(zone).toInstant();
    Instant windowEnd = today.plusDays(properties.windowDays()).atStartOfDay(zone).toInstant();
    List<Interval> booked = mergedByStart(bookedIntervals.between(windowStart, windowEnd));
    List<Slot> free = new ArrayList<>();
    int next = 0; // Слоты идут по времени, поэтому занятые интервалы просматриваются один раз.
    for (Slot slot : candidates(today, now, durationMinutes)) {
      while (next < booked.size() && !booked.get(next).endsAt().isAfter(slot.startsAt())) {
        next++;
      }
      if (next == booked.size() || !slot.overlaps(booked.get(next))) {
        free.add(slot);
      }
    }
    return free;
  }

  /**
   * Попадает ли начало в сетку Слотов (окно, рабочие часы, шаг, будущее) для длительности, без
   * учёта занятости.
   */
  public boolean isOnGrid(Instant startsAt, int durationMinutes) {
    Instant now = clock.instant();
    ZoneId zone = properties.timezone();
    LocalDate today = now.atZone(zone).toLocalDate();
    ZonedDateTime start = startsAt.atZone(zone);
    LocalDate date = start.toLocalDate();
    LocalTime time = start.toLocalTime();
    if (!startsAt.isAfter(now)
        || date.isBefore(today)
        || !date.isBefore(today.plusDays(properties.windowDays()))
        || isWeekend(date)
        || time.isBefore(properties.workStart())
        || !time.equals(time.truncatedTo(ChronoUnit.MINUTES))) {
      return false;
    }
    long minutesFromOpen = Duration.between(properties.workStart(), time).toMinutes();
    ZonedDateTime workEnd = date.atTime(properties.workEnd()).atZone(zone);
    return minutesFromOpen % properties.slotStepMinutes() == 0
        && !start.plusMinutes(durationMinutes).isAfter(workEnd);
  }

  /** Все Слоты сетки в будущем, без учёта занятости. */
  private List<Slot> candidates(LocalDate today, Instant now, int durationMinutes) {
    ZoneId zone = properties.timezone();
    List<Slot> slots = new ArrayList<>();
    for (int day = 0; day < properties.windowDays(); day++) {
      LocalDate date = today.plusDays(day);
      if (isWeekend(date)) {
        continue;
      }
      ZonedDateTime workEnd = date.atTime(properties.workEnd()).atZone(zone);
      ZonedDateTime start = date.atTime(properties.workStart()).atZone(zone);
      while (!start.plusMinutes(durationMinutes).isAfter(workEnd)) {
        Slot slot = new Slot(start.toInstant(), start.plusMinutes(durationMinutes).toInstant());
        if (slot.startsAt().isAfter(now)) {
          slots.add(slot);
        }
        start = start.plusMinutes(properties.slotStepMinutes());
      }
    }
    return slots;
  }

  /** Сортирует по началу и склеивает пересекающиеся и примыкающие интервалы. */
  private static List<Interval> mergedByStart(List<Interval> intervals) {
    List<Interval> sorted = new ArrayList<>(intervals);
    sorted.sort(Comparator.comparing(Interval::startsAt));
    List<Interval> merged = new ArrayList<>();
    for (Interval interval : sorted) {
      int last = merged.size() - 1;
      if (last >= 0 && !interval.startsAt().isAfter(merged.get(last).endsAt())) {
        Interval prev = merged.get(last);
        Instant end = interval.endsAt().isAfter(prev.endsAt()) ? interval.endsAt() : prev.endsAt();
        merged.set(last, new Interval(prev.startsAt(), end));
      } else {
        merged.add(interval);
      }
    }
    return merged;
  }

  private static boolean isWeekend(LocalDate date) {
    DayOfWeek dow = date.getDayOfWeek();
    return dow == DayOfWeek.SATURDAY || dow == DayOfWeek.SUNDAY;
  }
}
