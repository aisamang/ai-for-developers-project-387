package app.calendar.slot;

import java.time.Instant;
import java.util.List;

/**
 * Шов для тикета про Записи: источник занятых интервалов. Вычисление Слотов исключает любой
 * свободный Слот, пересекающийся с возвращённым интервалом. Реализует хранилище Записей.
 */
public interface BookedIntervals {

  /** Занятые интервалы, пересекающие [from, to). */
  List<Interval> between(Instant from, Instant to);
}
