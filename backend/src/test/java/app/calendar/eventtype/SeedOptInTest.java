package app.calendar.eventtype;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

class SeedOptInTest {

  @Nested
  @SpringBootTest(properties = "calendar.seed-event-types=true")
  @ActiveProfiles("prod")
  class Enabled {
    @Autowired EventTypeRepository repository;

    @Test
    void seedsShortAndLong() {
      assertThat(repository.findAll())
          .extracting(EventType::id)
          .containsExactlyInAnyOrder("short", "long");
    }
  }

  @Nested
  @SpringBootTest
  @ActiveProfiles("prod")
  class DefaultOff {
    @Autowired EventTypeRepository repository;

    @Test
    void seedsNothing() {
      assertThat(repository.findAll()).isEmpty();
    }
  }
}
