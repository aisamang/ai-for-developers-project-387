package app.calendar.eventtype;

import static com.atlassian.oai.validator.mockmvc.OpenApiValidationMatchers.openApi;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.atlassian.oai.validator.OpenApiInteractionValidator;
import com.atlassian.oai.validator.report.LevelResolver;
import com.atlassian.oai.validator.report.ValidationReport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultMatcher;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext
class AdminEventTypesApiTest {

  private static final String CONTRACT = "../typespec/tsp-output/openapi.yaml";

  // Invalid request bodies are sent on purpose, so only the response is checked against the
  // contract.
  private static final OpenApiInteractionValidator VALIDATOR =
      OpenApiInteractionValidator.createForSpecificationUrl(CONTRACT)
          .withLevelResolver(
              LevelResolver.create()
                  .withLevel("validation.request", ValidationReport.Level.IGNORE)
                  .build())
          .build();

  @Autowired MockMvc mockMvc;

  private static MockHttpServletRequestBuilder create(String json) {
    return post("/api/admin/event-types").contentType(MediaType.APPLICATION_JSON).content(json);
  }

  private static ResultMatcher matchesContract() {
    return openApi().isValid(VALIDATOR);
  }

  private static String body(String id, String title, String description, String duration) {
    return "{\"id\":%s,\"title\":%s,\"description\":%s,\"durationMinutes\":%s}"
        .formatted(id, title, description, duration);
  }

  @Test
  void createsEventTypeAndShowsItInCatalog() throws Exception {
    mockMvc
        .perform(create(body("\"intro-call\"", "\"Знакомство\"", "\"О себе\"", "15")))
        .andExpect(status().isCreated())
        .andExpect(matchesContract())
        .andExpect(jsonPath("$.id").value("intro-call"))
        .andExpect(jsonPath("$.title").value("Знакомство"))
        .andExpect(jsonPath("$.description").value("О себе"))
        .andExpect(jsonPath("$.durationMinutes").value(15));

    mockMvc
        .perform(get("/api/event-types"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[?(@.id == 'intro-call')]").isNotEmpty());
  }

  @Test
  void descriptionIsOptional() throws Exception {
    mockMvc
        .perform(create("{\"id\":\"no-desc\",\"title\":\"Без описания\",\"durationMinutes\":30}"))
        .andExpect(status().isCreated())
        .andExpect(matchesContract());
  }

  @Test
  void rejectsInvalidSlug() throws Exception {
    mockMvc
        .perform(create(body("\"Bad Slug\"", "\"T\"", "null", "15")))
        .andExpect(status().isBadRequest())
        .andExpect(matchesContract())
        .andExpect(jsonPath("$.code").value("validation_error"))
        .andExpect(jsonPath("$.fields.id").exists());
  }

  @Test
  void rejectsTooLongId() throws Exception {
    mockMvc
        .perform(create(body("\"" + "a".repeat(65) + "\"", "\"T\"", "null", "15")))
        .andExpect(status().isBadRequest())
        .andExpect(matchesContract())
        .andExpect(jsonPath("$.code").value("validation_error"))
        .andExpect(jsonPath("$.fields.id").exists());
    mockMvc
        .perform(create(body("\"" + "a".repeat(64) + "\"", "\"T\"", "null", "15")))
        .andExpect(status().isCreated());
  }

  @Test
  void rejectsMissingAndTooLongTitle() throws Exception {
    mockMvc
        .perform(create("{\"id\":\"a\",\"durationMinutes\":15}"))
        .andExpect(status().isBadRequest())
        .andExpect(matchesContract())
        .andExpect(jsonPath("$.fields.title").exists());
    mockMvc
        .perform(create(body("\"a\"", "\"" + "x".repeat(101) + "\"", "null", "15")))
        .andExpect(status().isBadRequest())
        .andExpect(matchesContract())
        .andExpect(jsonPath("$.fields.title").exists());
  }

  @Test
  void rejectsTooLongDescription() throws Exception {
    mockMvc
        .perform(create(body("\"a\"", "\"T\"", "\"" + "x".repeat(501) + "\"", "15")))
        .andExpect(status().isBadRequest())
        .andExpect(matchesContract())
        .andExpect(jsonPath("$.fields.description").exists());
  }

  @Test
  void rejectsDurationOtherThan15Or30() throws Exception {
    for (String duration : new String[] {"20", "\"15\"", "null"}) {
      mockMvc
          .perform(create(body("\"a\"", "\"T\"", "null", duration)))
          .andExpect(status().isBadRequest())
          .andExpect(matchesContract())
          .andExpect(jsonPath("$.code").value("validation_error"))
          .andExpect(jsonPath("$.fields.durationMinutes").exists());
    }
  }

  @Test
  void rejectsMalformedJson() throws Exception {
    mockMvc
        .perform(create("{oops"))
        .andExpect(status().isBadRequest())
        .andExpect(matchesContract())
        .andExpect(jsonPath("$.code").value("validation_error"));
  }

  @Test
  void rejectsDuplicateIdWith409() throws Exception {
    String json = body("\"dup-id\"", "\"Первый\"", "null", "15");
    mockMvc.perform(create(json)).andExpect(status().isCreated());
    mockMvc
        .perform(create(json))
        .andExpect(status().isConflict())
        .andExpect(matchesContract())
        .andExpect(jsonPath("$.code").value("event_type_exists"))
        .andExpect(jsonPath("$.message").isNotEmpty());
  }
}
