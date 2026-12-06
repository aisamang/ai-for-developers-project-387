package app.calendar.slot;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest(properties = "calendar.fixed-now=2026-12-07T07:00:00Z")
@ActiveProfiles("dev")
class FixedNowTest {

  @Autowired Clock clock;

  @Test
  void fixedNowOverridesClockInDevProfile() {
    assertThat(clock.instant()).isEqualTo(Instant.parse("2026-12-07T07:00:00Z"));
  }
}
