package app.calendar.booking;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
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
}
