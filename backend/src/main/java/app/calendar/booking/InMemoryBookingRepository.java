package app.calendar.booking;

import app.calendar.slot.BookedIntervals;
import app.calendar.slot.Interval;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Repository;

/**
 * Записи в памяти процесса (ADR 0001). Проверка пересечения и сохранение выполняются под одной
 * глобальной блокировкой, поэтому из конкурирующих запросов на одно время проходит один.
 */
@Repository
class InMemoryBookingRepository implements BookingRepository, BookedIntervals {

  private final Object lock = new Object();
  private final List<Booking> bookings = new ArrayList<>();

  @Override
  public boolean saveIfFree(Booking booking) {
    synchronized (lock) {
      Interval wanted = booking.interval();
      if (bookings.stream().anyMatch(existing -> existing.interval().overlaps(wanted))) {
        return false;
      }
      bookings.add(booking);
      return true;
    }
  }

  @Override
  public List<Booking> findAll() {
    synchronized (lock) {
      return bookings.stream().sorted(Comparator.comparing(Booking::startsAt)).toList();
    }
  }

  @Override
  public List<Interval> between(Instant from, Instant to) {
    synchronized (lock) {
      Interval range = new Interval(from, to);
      return bookings.stream().map(Booking::interval).filter(i -> i.overlaps(range)).toList();
    }
  }

  @Override
  public CancelResult cancelIfFuture(String id, Instant now) {
    synchronized (lock) {
      for (int i = 0; i < bookings.size(); i++) {
        Booking booking = bookings.get(i);
        if (booking.id().equals(id)) {
          if (!booking.startsAt().isAfter(now)) {
            return CancelResult.NOT_CANCELLABLE;
          }
          // ДЕМО: запись не удаляется, слот остаётся занятым
          return CancelResult.CANCELLED;
        }
      }
      return CancelResult.NOT_FOUND;
    }
  }
}
