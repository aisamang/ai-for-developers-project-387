package app.calendar.booking;

import static com.atlassian.oai.validator.mockmvc.OpenApiValidationMatchers.openApi;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(BookingsApiTest.FixedClock.class)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class BookingsApiTest {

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

  /** Время по Москве во вторник 2026-12-01 (UTC+3), в UTC. */
  private static String tue(String moscowTime) {
    int h = Integer.parseInt(moscowTime.substring(0, 2)) - 3;
    return "2026-12-01T%02d:%s:00Z".formatted(h, moscowTime.substring(3));
  }

  private static String json(
      String eventTypeId, String startsAt, String name, String email, String comment) {
    return "{\"eventTypeId\":%s,\"startsAt\":%s,\"guestName\":%s,\"guestEmail\":%s%s}"
        .formatted(
            q(eventTypeId),
            q(startsAt),
            q(name),
            q(email),
            comment == null ? "" : ",\"comment\":" + q(comment));
  }

  private static String q(String s) {
    return "\"" + s.replace("\"", "\\\"") + "\"";
  }

  private ResultActions book(String eventTypeId, String startsAt) throws Exception {
    return book(json(eventTypeId, startsAt, "Анна", "anna@example.com", null));
  }

  private ResultActions book(String body) throws Exception {
    return mockMvc.perform(
        post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(body));
  }

  private void expectInvalid(ResultActions result, String field) throws Exception {
    result.andExpect(openApi().isValid(CONTRACT));
    expectInvalidIgnoringContract(result, field);
  }

  /** Для запросов, которые уже нарушают контракт (maxLength): сверять их с контрактом нельзя. */
  private void expectInvalidIgnoringContract(ResultActions result, String field) throws Exception {
    result
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("validation_error"))
        .andExpect(jsonPath("$.fields." + field).isNotEmpty());
  }

  @Test
  void createsBookingWithNestedEventType() throws Exception {
    book(json("long", tue("10:00"), "Анна", "anna@example.com", "Привет"))
        .andExpect(status().isCreated())
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$.id").isNotEmpty())
        .andExpect(jsonPath("$.eventTypeId").value("long"))
        .andExpect(jsonPath("$.eventType.title").value("Длинный звонок"))
        .andExpect(jsonPath("$.startsAt").value(tue("10:00")))
        .andExpect(jsonPath("$.endsAt").value(tue("10:30")))
        .andExpect(jsonPath("$.guestName").value("Анна"))
        .andExpect(jsonPath("$.guestEmail").value("anna@example.com"))
        .andExpect(jsonPath("$.comment").value("Привет"));
  }

  @Test
  void rejectsEmptyName() throws Exception {
    expectInvalid(book(json("short", tue("10:00"), "  ", "a@b.ru", null)), "guestName");
  }

  @Test
  void rejectsTooLongName() throws Exception {
    expectInvalidIgnoringContract(
        book(json("short", tue("10:00"), "я".repeat(101), "a@b.ru", null)), "guestName");
  }

  @Test
  void rejectsBadEmail() throws Exception {
    expectInvalid(book(json("short", tue("10:00"), "Анна", "not-an-email", null)), "guestEmail");
  }

  @Test
  void rejectsTooLongComment() throws Exception {
    expectInvalidIgnoringContract(
        book(json("short", tue("10:00"), "Анна", "a@b.ru", "я".repeat(501))), "comment");
  }

  @Test
  void rejectsStartInThePast() throws Exception {
    // Monday 12:45 MSK, before the fixed clock of 13:00.
    expectInvalid(book("short", "2026-11-30T09:45:00Z"), "startsAt");
  }

  @Test
  void rejectsStartOutsideWorkingHours() throws Exception {
    expectInvalid(book("short", tue("08:45")), "startsAt");
    expectInvalid(book("long", tue("17:45")), "startsAt");
  }

  @Test
  void rejectsStartOnWeekend() throws Exception {
    expectInvalid(book("short", "2026-12-05T07:00:00Z"), "startsAt");
  }

  @Test
  void rejectsStartOffTheFifteenMinuteStep() throws Exception {
    expectInvalid(book("short", "2026-12-01T07:07:00Z"), "startsAt");
  }

  @Test
  void rejectsStartBeyondTheBookingWindow() throws Exception {
    // Window is 14 days from Monday 30 Nov; 14 Dec is the first day outside.
    expectInvalid(book("short", "2026-12-14T07:00:00Z"), "startsAt");
  }

  @Test
  void rejectsMissingFieldsAndMalformedBody() throws Exception {
    book("{\"eventTypeId\":\"short\"}")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("validation_error"));
    book("not json")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("validation_error"));
  }

  @Test
  void thirtyMinutesAtTenConflictsWithFifteenAtQuarterPastTen() throws Exception {
    book("long", tue("10:00")).andExpect(status().isCreated());
    book("short", tue("10:15"))
        .andExpect(status().isConflict())
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$.code").value("slot_taken"))
        .andExpect(jsonPath("$.message").value("Это время уже занято, выберите другое"));
  }

  @Test
  void fifteenMinutesAtHalfPastTenIsAdjacentAndAccepted() throws Exception {
    book("long", tue("10:00")).andExpect(status().isCreated());
    book("short", tue("10:30")).andExpect(status().isCreated());
  }

  @Test
  void occupiedSlotIsHiddenForAnotherEventType() throws Exception {
    mockMvc
        .perform(get("/api/event-types/short/slots"))
        .andExpect(jsonPath("$[*].startsAt", hasItem(tue("10:15"))));
    book("long", tue("10:00")).andExpect(status().isCreated());
    mockMvc
        .perform(get("/api/event-types/short/slots"))
        .andExpect(jsonPath("$[*].startsAt", not(hasItem(tue("10:00")))))
        .andExpect(jsonPath("$[*].startsAt", not(hasItem(tue("10:15")))))
        .andExpect(jsonPath("$[*].startsAt", hasItem(tue("10:30"))));
  }

  @Test
  void unknownEventTypeIsNotFound() throws Exception {
    book("nope", tue("10:00"))
        .andExpect(status().isNotFound())
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$.code").value("not_found"));
  }

  @Test
  void twoConcurrentRequestsForTheSameTimeGiveOneCreatedAndOneConflict() throws Exception {
    ExecutorService pool = Executors.newFixedThreadPool(2);
    try {
      // 16 rounds, each in its own 30-minute window, so rounds never collide with each other.
      for (int round = 0; round < 16; round++) {
        String time = tue("%02d:%02d".formatted(9 + round / 2, round % 2 * 30));
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> results = new ArrayList<>();
        for (String type : new String[] {"short", "long"}) {
          results.add(
              pool.submit(() -> {
                start.await();
                return book(type, time).andReturn().getResponse().getStatus();
              }));
        }
        start.countDown();
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> f : results) {
          statuses.add(f.get());
        }
        statuses.sort(Integer::compare);
        assertEquals(List.of(201, 409), statuses, "round " + round + " at " + time);
      }
    } finally {
      pool.shutdownNow();
    }
  }
}
