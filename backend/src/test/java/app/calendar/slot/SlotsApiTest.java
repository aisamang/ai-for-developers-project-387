package app.calendar.slot;

import static com.atlassian.oai.validator.mockmvc.OpenApiValidationMatchers.openApi;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(SlotsApiTest.FixedClock.class)
class SlotsApiTest {

  private static final String CONTRACT = "../typespec/tsp-output/openapi.yaml";

  @TestConfiguration
  static class FixedClock {
    @Bean
    @Primary
    Clock fixedClock() {
      // Monday 2026-11-30 13:00 MSK.
      return Clock.fixed(Instant.parse("2026-11-30T10:00:00Z"), ZoneOffset.UTC);
    }
  }

  @Autowired MockMvc mockMvc;

  @Test
  void returnsEventTypeById() throws Exception {
    mockMvc
        .perform(get("/api/event-types/short"))
        .andExpect(status().isOk())
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$.id").value("short"))
        .andExpect(jsonPath("$.durationMinutes").value(15));
  }

  @Test
  void unknownEventTypeIsNotFoundPerContract() throws Exception {
    mockMvc
        .perform(get("/api/event-types/nope"))
        .andExpect(status().isNotFound())
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$.code").value("not_found"));
  }

  @Test
  void listsSlotsAsFlatUtcArrayPerContract() throws Exception {
    mockMvc
        .perform(get("/api/event-types/long/slots"))
        .andExpect(status().isOk())
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$[0].startsAt").value("2026-11-30T10:15:00Z"))
        .andExpect(jsonPath("$[0].endsAt").value("2026-11-30T10:45:00Z"));
  }

  @Test
  void slotsOfUnknownEventTypeAreNotFoundPerContract() throws Exception {
    mockMvc
        .perform(get("/api/event-types/nope/slots"))
        .andExpect(status().isNotFound())
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$.code").value("not_found"));
  }
}
