package app.calendar.slot;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import org.junit.jupiter.api.Test;

/** Правило пересечения [start, end): startA < endB и startB < endA. */
class IntervalTest {

  private static Interval at(String start, String end) {
    return new Interval(
        Instant.parse("2026-12-01T" + start + ":00Z"), Instant.parse("2026-12-01T" + end + ":00Z"));
  }

  @Test
  void overlapRuleFullContainmentOverlaps() {
    assertTrue(at("10:00", "11:00").overlaps(at("10:15", "10:30")));
    assertTrue(at("10:15", "10:30").overlaps(at("10:00", "11:00")));
  }

  @Test
  void overlapRulePartialOverlapsInBothDirections() {
    assertTrue(at("10:00", "11:00").overlaps(at("10:30", "11:30")));
    assertTrue(at("10:30", "11:30").overlaps(at("10:00", "11:00")));
  }

  @Test
  void overlapRuleSameIntervalOverlaps() {
    assertTrue(at("10:00", "10:30").overlaps(at("10:00", "10:30")));
  }

  @Test
  void overlapRuleAdjacentIntervalsDoNotOverlap() {
    assertFalse(at("10:00", "11:00").overlaps(at("11:00", "11:30")));
    assertFalse(at("11:00", "11:30").overlaps(at("10:00", "11:00")));
  }

  @Test
  void overlapRuleDisjointIntervalsDoNotOverlap() {
    assertFalse(at("10:00", "10:30").overlaps(at("11:00", "11:30")));
  }

  @Test
  void overlapRuleThirtyMinutesAtTenAndFifteenAtQuarterPastConflict() {
    assertTrue(at("10:00", "10:30").overlaps(at("10:15", "10:30")));
    assertFalse(at("10:00", "10:30").overlaps(at("10:30", "10:45")));
  }
}
