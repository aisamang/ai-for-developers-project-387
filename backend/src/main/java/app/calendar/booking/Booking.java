package app.calendar.booking;

import app.calendar.eventtype.EventType;
import app.calendar.slot.Interval;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.Instant;

/** Запись: подтверждённое бронирование Слота Гостем. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record Booking(
    String id,
    EventType eventType,
    Instant startsAt,
    Instant endsAt,
    String guestName,
    String guestEmail,
    String comment) {

  @JsonProperty("eventTypeId")
  public String eventTypeId() {
    return eventType.id();
  }

  @JsonIgnore
  public Interval interval() {
    return new Interval(startsAt, endsAt);
  }
}
