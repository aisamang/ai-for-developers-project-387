package app.calendar.booking;

import java.time.Instant;
import java.util.List;

public interface BookingRepository {

  enum CancelResult {
    CANCELLED,
    NOT_FOUND,
    NOT_CANCELLABLE
  }

  /**
   * Атомарно: сохраняет Запись, только если её интервал не пересекается ни с одной сохранённой
   * Записью (любого Типа встречи); иначе ничего не сохраняет и возвращает false.
   */
  boolean saveIfFree(Booking booking);

  /** Все Записи по времени начала. */
  List<Booking> findAll();

  /**
   * Атомарно: удаляет Запись, только если она существует и её начало строго позже now. Иначе ничего
   * не меняет и возвращает причину.
   */
  CancelResult cancelIfFuture(String id, Instant now);
}
