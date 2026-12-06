package app.calendar.slot;

import java.time.Instant;

/** Занятый интервал времени [startsAt, endsAt). */
public record Interval(Instant startsAt, Instant endsAt) {

  /**
   * Правило пересечения Записей и Слотов: интервалы [start, end) пересекаются, если startA < endB и
   * startB < endA. Примыкание (конец одного равен началу другого) не пересечение. Единственное
   * место, где это правило определено.
   */
  public boolean overlaps(Interval other) {
    return startsAt.isBefore(other.endsAt) && other.startsAt.isBefore(endsAt);
  }
}
