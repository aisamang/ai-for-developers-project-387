package app.calendar.slot;

import static java.util.stream.Collectors.toSet;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;
import org.junit.jupiter.api.Test;

class SlotCalculatorTest {

  private static final ZoneId MOSCOW = ZoneId.of("Europe/Moscow");

  private static final CalendarProperties DEFAULTS =
      new CalendarProperties(MOSCOW, LocalTime.of(9, 0), LocalTime.of(18, 0), 15, 14);

  private static SlotCalculator calculator(String nowUtc, BookedIntervals booked) {
    Clock clock = Clock.fixed(Instant.parse(nowUtc), ZoneOffset.UTC);
    return new SlotCalculator(DEFAULTS, clock, booked);
  }

  private static SlotCalculator calculator(String nowUtc) {
    return calculator(nowUtc, (from, to) -> List.of());
  }

  private static Slot slot(String startUtc, int minutes) {
    Instant start = Instant.parse(startUtc);
    return new Slot(start, start.plusSeconds(minutes * 60L));
  }

  // 2026-11-30 is a Monday.

  @Test
  void todayOnlyOffersSlotsStrictlyAfterNow() {
    // 13:00 MSK exactly: 13:00 is not "later than now", 13:15 is.
    var slots = calculator("2026-11-30T10:00:00Z").freeSlots(15);

    assertThat(slots.getFirst()).isEqualTo(slot("2026-11-30T10:15:00Z", 15));
  }

  @Test
  void beforeWorkStartFirstSlotIsWorkStart() {
    // 08:00 MSK
    var slots = calculator("2026-11-30T05:00:00Z").freeSlots(15);

    assertThat(slots.getFirst()).isEqualTo(slot("2026-11-30T06:00:00Z", 15));
  }

  @Test
  void weekendsHaveNoSlots() {
    // Saturday 2026-12-05 15:00 MSK: next slot is Monday 09:00 MSK.
    var slots = calculator("2026-12-05T12:00:00Z").freeSlots(15);

    assertThat(slots.getFirst()).isEqualTo(slot("2026-12-07T06:00:00Z", 15));
  }

  @Test
  void slotMustFitEntirelyIntoWorkingHours() {
    var now = "2026-11-30T05:00:00Z"; // Monday 08:00 MSK
    var short15 = calculator(now).freeSlots(15);
    var long30 = calculator(now).freeSlots(30);

    // Monday: last 15-minute slot starts 17:45 MSK, last 30-minute slot 17:30 MSK.
    assertThat(short15).contains(slot("2026-11-30T14:45:00Z", 15));
    assertThat(short15).doesNotContain(slot("2026-11-30T15:00:00Z", 15));
    assertThat(long30).contains(slot("2026-11-30T14:30:00Z", 30));
    assertThat(long30).doesNotContain(slot("2026-11-30T14:45:00Z", 30));
  }

  @Test
  void windowCoversFourteenDaysStartingToday() {
    // Monday 08:00 MSK: window is 2026-11-30 .. 2026-12-13, ten working days of 36 slots.
    var slots = calculator("2026-11-30T05:00:00Z").freeSlots(15);

    assertThat(slots).hasSize(10 * 36);
    assertThat(slots.getLast()).isEqualTo(slot("2026-12-11T14:45:00Z", 15));
  }

  @Test
  void windowDayAndBoundariesFollowOwnerTimezone() {
    // 22:00Z is already Tuesday 01:00 MSK, so the window starts on 2026-12-01.
    var slots = calculator("2026-11-30T22:00:00Z").freeSlots(15);

    assertThat(slots.getFirst()).isEqualTo(slot("2026-12-01T06:00:00Z", 15));
  }

  @Test
  void isOnGridAgreesWithGeneratedSlotsAcrossTheWindow() {
    var calc = calculator("2026-11-30T10:00:00Z");
    Instant from = Instant.parse("2026-11-29T00:00:00Z");
    for (int duration : new int[] {15, 30}) {
      var expected = calc.freeSlots(duration).stream().map(Slot::startsAt).collect(toSet());
      for (int minute = 0; minute < 17 * 24 * 60; minute += 5) {
        Instant t = from.plusSeconds(minute * 60L);
        assertThat(calc.isOnGrid(t, duration))
            .as("%s/%d", t, duration)
            .isEqualTo(expected.contains(t));
      }
      assertThat(calc.isOnGrid(Instant.parse("2026-12-01T06:00:30Z"), duration)).isFalse();
    }
  }

  @Test
  void slotsAreSortedByTime() {
    var slots = calculator("2026-11-30T05:00:00Z").freeSlots(30);

    assertThat(slots).isSortedAccordingTo(Comparator.comparing(Slot::startsAt));
  }

  @Test
  void excludesSlotsOverlappingBookedIntervalsButKeepsAdjacentOnes() {
    // Booked 10:00-11:00 MSK on Monday = 07:00-08:00Z.
    var booked =
        List.of(
            new Interval(
                Instant.parse("2026-11-30T07:00:00Z"), Instant.parse("2026-11-30T08:00:00Z")));

    var slots = calculator("2026-11-30T05:00:00Z", (from, to) -> booked).freeSlots(30);

    assertThat(slots).doesNotContain(slot("2026-11-30T06:45:00Z", 30)); // 09:45-10:15 overlaps
    assertThat(slots).doesNotContain(slot("2026-11-30T07:00:00Z", 30));
    assertThat(slots).doesNotContain(slot("2026-11-30T07:30:00Z", 30));
    assertThat(slots).contains(slot("2026-11-30T06:30:00Z", 30)); // ends exactly at 10:00
    assertThat(slots).contains(slot("2026-11-30T08:00:00Z", 30)); // starts exactly at 11:00
  }
}
