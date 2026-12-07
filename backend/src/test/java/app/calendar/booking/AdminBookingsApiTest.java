package app.calendar.booking;

import static com.atlassian.oai.validator.mockmvc.OpenApiValidationMatchers.openApi;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import app.calendar.eventtype.EventType;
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
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(AdminBookingsApiTest.FixedClock.class)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class AdminBookingsApiTest {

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
  @Autowired BookingRepository bookings;

  private void book(String eventTypeId, String startsAt, String name, String email)
      throws Exception {
    mockMvc
        .perform(
            post("/api/bookings")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"eventTypeId\":\"%s\",\"startsAt\":\"%s\",\"guestName\":\"%s\",\"guestEmail\":\"%s\"}"
                        .formatted(eventTypeId, startsAt, name, email)))
        .andExpect(status().isCreated());
  }

  @Test
  void emptyListWhenNoBookings() throws Exception {
    mockMvc
        .perform(get("/api/admin/bookings"))
        .andExpect(status().isOk())
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$.length()").value(0));
  }

  @Test
  void listsUpcomingBookingsOfAllEventTypesByStartAscending() throws Exception {
    book("long", "2026-12-02T10:00:00Z", "Борис", "boris@example.com");
    book("short", "2026-12-01T07:00:00Z", "Анна", "anna@example.com");
    book("short", "2026-12-01T12:00:00Z", "Вера", "vera@example.com");

    mockMvc
        .perform(get("/api/admin/bookings"))
        .andExpect(status().isOk())
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$.length()").value(3))
        .andExpect(jsonPath("$[0].guestName").value("Анна"))
        .andExpect(jsonPath("$[0].eventType.id").value("short"))
        .andExpect(jsonPath("$[0].eventType.title").value("Короткий звонок"))
        .andExpect(jsonPath("$[0].startsAt").value("2026-12-01T07:00:00Z"))
        .andExpect(jsonPath("$[1].guestName").value("Вера"))
        .andExpect(jsonPath("$[2].guestName").value("Борис"))
        .andExpect(jsonPath("$[2].eventType.id").value("long"))
        .andExpect(jsonPath("$[2].guestEmail").value("boris@example.com"));
  }

  @Test
  void excludesPastBookings() throws Exception {
    book("short", "2026-12-01T07:00:00Z", "Анна", "anna@example.com");
    EventType type = new EventType("short", "Короткий звонок", null, 15);
    // Ended before the fixed clock (13:00 MSK Monday): past.
    bookings.saveIfFree(
        new Booking(
            "past",
            type,
            Instant.parse("2026-11-30T08:00:00Z"),
            Instant.parse("2026-11-30T08:15:00Z"),
            "Прошлый",
            "past@example.com",
            null));

    mockMvc
        .perform(get("/api/admin/bookings"))
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].guestName").value("Анна"));
  }

  @Test
  void cancelsUpcomingBookingAndFreesSlot() throws Exception {
    book("long", "2026-12-01T07:00:00Z", "Анна", "anna@example.com");
    String id = bookings.findAll().get(0).id();

    mockMvc
        .perform(delete("/api/admin/bookings/{id}", id))
        .andExpect(status().isNoContent())
        .andExpect(openApi().isValid(CONTRACT));

    mockMvc
        .perform(get("/api/admin/bookings"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(0));

    mockMvc
        .perform(get("/api/event-types/long/slots"))
        .andExpect(
            jsonPath("$[*].startsAt", org.hamcrest.Matchers.hasItem("2026-12-01T07:00:00Z")));
  }

  @Test
  void cancellingLongBookingFreesOverlappingShortSlotsForAnotherType() throws Exception {
    book("long", "2026-12-01T07:00:00Z", "Анна", "anna@example.com");
    String id = bookings.findAll().get(0).id();
    mockMvc
        .perform(get("/api/event-types/short/slots"))
        .andExpect(
            jsonPath(
                "$[*].startsAt",
                org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem("2026-12-01T07:00:00Z"))))
        .andExpect(
            jsonPath(
                "$[*].startsAt",
                org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem("2026-12-01T07:15:00Z"))));

    mockMvc.perform(delete("/api/admin/bookings/{id}", id)).andExpect(status().isNoContent());

    mockMvc
        .perform(get("/api/event-types/short/slots"))
        .andExpect(jsonPath("$[*].startsAt", org.hamcrest.Matchers.hasItem("2026-12-01T07:00:00Z")))
        .andExpect(
            jsonPath("$[*].startsAt", org.hamcrest.Matchers.hasItem("2026-12-01T07:15:00Z")));
  }

  @Test
  void cancelNotFoundAndRepeatedCancelReturn404() throws Exception {
    mockMvc
        .perform(delete("/api/admin/bookings/{id}", "missing"))
        .andExpect(status().isNotFound())
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$.code").value("not_found"));

    book("short", "2026-12-01T07:00:00Z", "Анна", "anna@example.com");
    String id = bookings.findAll().get(0).id();
    mockMvc.perform(delete("/api/admin/bookings/{id}", id)).andExpect(status().isNoContent());
    mockMvc
        .perform(delete("/api/admin/bookings/{id}", id))
        .andExpect(status().isNotFound())
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$.code").value("not_found"));
  }

  @Test
  void cancelStartedOrPastBookingReturnsConflictAndKeepsIt() throws Exception {
    EventType type = new EventType("short", "Короткий звонок", null, 15);
    // ongoing: startsAt < now < endsAt (started 12:45 MSK, now 13:00 MSK, ends 13:15 MSK)
    bookings.saveIfFree(
        new Booking(
            "ongoing",
            type,
            Instant.parse("2026-11-30T09:45:00Z"),
            Instant.parse("2026-11-30T10:15:00Z"),
            "Идущая",
            "ongoing@example.com",
            null));
    // past
    bookings.saveIfFree(
        new Booking(
            "past2",
            type,
            Instant.parse("2026-11-30T08:00:00Z"),
            Instant.parse("2026-11-30T08:15:00Z"),
            "Прошлая",
            "past2@example.com",
            null));
    book("short", "2026-12-01T07:00:00Z", "Анна", "anna@example.com");

    mockMvc
        .perform(delete("/api/admin/bookings/{id}", "ongoing"))
        .andExpect(status().isConflict())
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$.code").value("not_cancellable"));

    mockMvc
        .perform(delete("/api/admin/bookings/{id}", "past2"))
        .andExpect(status().isConflict())
        .andExpect(openApi().isValid(CONTRACT))
        .andExpect(jsonPath("$.code").value("not_cancellable"));

    mockMvc
        .perform(get("/api/admin/bookings"))
        .andExpect(jsonPath("$.length()").value(2))
        .andExpect(jsonPath("$[0].guestName").value("Идущая"))
        .andExpect(jsonPath("$[1].guestName").value("Анна"));
  }

  @Test
  void cancellingOneBookingDoesNotAffectOthers() throws Exception {
    book("short", "2026-12-01T07:00:00Z", "Анна", "anna@example.com");
    book("long", "2026-12-02T10:00:00Z", "Борис", "boris@example.com");
    String firstId =
        bookings.findAll().stream()
            .filter(b -> b.guestName().equals("Анна"))
            .findFirst()
            .orElseThrow()
            .id();

    mockMvc.perform(delete("/api/admin/bookings/{id}", firstId)).andExpect(status().isNoContent());

    mockMvc
        .perform(get("/api/admin/bookings"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].guestName").value("Борис"));
  }
}
