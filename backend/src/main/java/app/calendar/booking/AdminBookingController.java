package app.calendar.booking;

import app.calendar.eventtype.ApiError;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
class AdminBookingController {

  private final BookingRepository bookings;
  private final Clock clock;

  AdminBookingController(BookingRepository bookings, Clock clock) {
    this.bookings = bookings;
    this.clock = clock;
  }

  /** Предстоящие Записи всех Типов встреч: ещё не закончились, по началу по возрастанию. */
  @GetMapping("/api/admin/bookings")
  List<Booking> upcoming() {
    Instant now = clock.instant();
    return bookings.findAll().stream().filter(b -> b.endsAt().isAfter(now)).toList();
  }

  @DeleteMapping("/api/admin/bookings/{id}")
  ResponseEntity<?> cancel(@PathVariable String id) {
    return switch (bookings.cancelIfFuture(id, clock.instant())) {
      case CANCELLED -> ResponseEntity.noContent().build();
      case NOT_FOUND ->
          ResponseEntity.status(HttpStatus.NOT_FOUND)
              .body(new ApiError("not_found", "Запись не найдена", null));
      case NOT_CANCELLABLE ->
          ResponseEntity.status(HttpStatus.CONFLICT)
              .body(new ApiError("not_cancellable", "Эту запись уже нельзя отменить", null));
    };
  }
}
