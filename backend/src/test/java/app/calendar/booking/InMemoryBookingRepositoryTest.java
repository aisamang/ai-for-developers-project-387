package app.calendar.booking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import app.calendar.eventtype.EventType;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;

class InMemoryBookingRepositoryTest {

  private static Booking booking(String id, String start, int minutes) {
    Instant s = Instant.parse("2026-12-01T" + start + ":00Z");
    return new Booking(
        id,
        new EventType("t", "T", null, minutes),
        s,
        s.plusSeconds(minutes * 60L),
        "Имя",
        "a@b.ru",
        null);
  }

  @Test
  void rejectsOverlapAndAcceptsAdjacent() {
    var repo = new InMemoryBookingRepository();
    assertTrue(repo.saveIfFree(booking("1", "10:00", 30)));
    assertFalse(repo.saveIfFree(booking("2", "10:15", 15)));
    assertTrue(repo.saveIfFree(booking("3", "10:30", 15)));
    assertEquals(2, repo.findAll().size());
  }

  @Test
  void betweenReturnsOnlyIntervalsOverlappingTheRange() {
    var repo = new InMemoryBookingRepository();
    repo.saveIfFree(booking("1", "09:00", 30));
    repo.saveIfFree(booking("2", "10:00", 30));
    repo.saveIfFree(booking("3", "12:00", 30));
    var found =
        repo.between(Instant.parse("2026-12-01T09:30:00Z"), Instant.parse("2026-12-01T12:00:00Z"));
    assertEquals(List.of(booking("2", "10:00", 30).interval()), found);
  }

  @Test
  void onlyOneOfManyConcurrentSavesForTheSameTimeWins() throws Exception {
    ExecutorService pool = Executors.newFixedThreadPool(8);
    try {
      for (int round = 0; round < 50; round++) {
        var repo = new InMemoryBookingRepository();
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Boolean>> results = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
          Booking b = booking("b" + i, "10:00", 30);
          results.add(
              pool.submit(() -> {
                start.await();
                return repo.saveIfFree(b);
              }));
        }
        start.countDown();
        int wins = 0;
        for (Future<Boolean> f : results) {
          if (f.get()) wins++;
        }
        assertEquals(1, wins);
        assertEquals(1, repo.findAll().size());
      }
    } finally {
      pool.shutdownNow();
    }
  }

  @Test
  void cancelsOnlyFutureBookingAndDistinguishesOutcomes() {
    var repo = new InMemoryBookingRepository();
    var b = booking("b1", "10:00", 30);
    repo.saveIfFree(b);
    repo.saveIfFree(booking("b2", "11:00", 30));
    Instant now = Instant.parse("2026-12-01T09:00:00Z");
    assertEquals(BookingRepository.CancelResult.CANCELLED, repo.cancelIfFuture("b1", now));
    assertEquals(1, repo.findAll().size());
    assertEquals("b2", repo.findAll().get(0).id());
    assertEquals(BookingRepository.CancelResult.NOT_FOUND, repo.cancelIfFuture("b1", now));
    assertEquals(BookingRepository.CancelResult.NOT_FOUND, repo.cancelIfFuture("missing", now));
  }

  @Test
  void refusesToCancelStartedOrPastBooking() {
    var repo = new InMemoryBookingRepository();
    repo.saveIfFree(booking("b1", "10:00", 30));
    assertEquals(
        BookingRepository.CancelResult.NOT_CANCELLABLE,
        repo.cancelIfFuture("b1", Instant.parse("2026-12-01T10:00:00Z")));
    // ongoing: startsAt < now < endsAt
    assertEquals(
        BookingRepository.CancelResult.NOT_CANCELLABLE,
        repo.cancelIfFuture("b1", Instant.parse("2026-12-01T10:15:00Z")));
    assertEquals(
        BookingRepository.CancelResult.NOT_CANCELLABLE,
        repo.cancelIfFuture("b1", Instant.parse("2026-12-01T10:30:00Z")));
    assertEquals(1, repo.findAll().size());
  }
}
