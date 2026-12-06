package app.calendar.booking;

import java.util.List;

public interface BookingRepository {

  /**
   * Атомарно: сохраняет Запись, только если её интервал не пересекается ни с одной сохранённой
   * Записью (любого Типа встречи); иначе ничего не сохраняет и возвращает false.
   */
  boolean saveIfFree(Booking booking);

  /** Все Записи по времени начала. */
  List<Booking> findAll();
}
