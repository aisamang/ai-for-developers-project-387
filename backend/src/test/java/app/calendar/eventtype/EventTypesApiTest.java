package app.calendar.eventtype;

import static com.atlassian.oai.validator.mockmvc.OpenApiValidationMatchers.openApi;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

class EventTypesApiTest {

  private static final String CONTRACT = "../typespec/tsp-output/openapi.yaml";

  @Nested
  @SpringBootTest
  @AutoConfigureMockMvc
  @ActiveProfiles("test")
  class WithSeedData {

    @Autowired MockMvc mockMvc;

    @Test
    void listsShortAndLongEventTypesPerContract() throws Exception {
      mockMvc
          .perform(get("/api/event-types"))
          .andExpect(status().isOk())
          .andExpect(openApi().isValid(CONTRACT))
          .andExpect(jsonPath("$.length()").value(2))
          .andExpect(jsonPath("$[?(@.id == 'short')].durationMinutes").value(contains(15)))
          .andExpect(jsonPath("$[?(@.id == 'long')].durationMinutes").value(contains(30)));
    }
  }

  @Nested
  @SpringBootTest
  @AutoConfigureMockMvc
  class WithoutProfile {

    @Autowired MockMvc mockMvc;

    @Test
    void returnsEmptyCatalogPerContract() throws Exception {
      mockMvc
          .perform(get("/api/event-types"))
          .andExpect(status().isOk())
          .andExpect(openApi().isValid(CONTRACT))
          .andExpect(jsonPath("$.length()").value(0));
    }
  }
}
