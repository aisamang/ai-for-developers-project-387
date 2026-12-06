package app.calendar.booking;

import app.calendar.eventtype.ApiError;
import app.calendar.eventtype.EventType;
import app.calendar.eventtype.EventTypeRepository;
import app.calendar.slot.SlotCalculator;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class BookingController {

  private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

  private final EventTypeRepository eventTypes;
  private final BookingRepository bookings;
  private final SlotCalculator calculator;

  BookingController(
      EventTypeRepository eventTypes, BookingRepository bookings, SlotCalculator calculator) {
    this.eventTypes = eventTypes;
    this.bookings = bookings;
    this.calculator = calculator;
  }

  @PostMapping("/api/bookings")
  ResponseEntity<?> create(@RequestBody Map<String, Object> body) {
    Map<String, String> fields = new LinkedHashMap<>();
    if (!(body.get("eventTypeId") instanceof String id) || id.isBlank()) {
      fields.put("eventTypeId", "Обязательное поле");
      return invalid(fields);
    }
    Optional<EventType> found = eventTypes.findById(id);
    if (found.isEmpty()) {
      return ResponseEntity.status(HttpStatus.NOT_FOUND)
          .body(new ApiError("not_found", "Тип встречи не найден", null));
    }
    EventType eventType = found.get();

    String name = body.get("guestName") instanceof String s ? s.strip() : null;
    if (name == null || name.isEmpty()) {
      fields.put("guestName", "Введите имя");
    } else if (name.length() > 100) {
      fields.put("guestName", "Не длиннее 100 символов");
    }
    String email = body.get("guestEmail") instanceof String s ? s.strip() : null;
    if (email == null || !EMAIL.matcher(email).matches()) {
      fields.put("guestEmail", "Введите корректный email");
    }
    String comment = null;
    Object rawComment = body.get("comment");
    if (rawComment instanceof String s) {
      comment = s;
      if (s.length() > 500) {
        fields.put("comment", "Не длиннее 500 символов");
      }
    } else if (rawComment != null) {
      fields.put("comment", "Комментарий должен быть текстом");
    }
    Instant startsAt = parseInstant(body.get("startsAt"));
    if (startsAt == null) {
      fields.put("startsAt", "Укажите время начала в формате ISO 8601");
    } else if (!calculator.isOnGrid(startsAt, eventType.durationMinutes())) {
      fields.put("startsAt", "Это время недоступно для записи");
    }
    if (!fields.isEmpty()) {
      return invalid(fields);
    }

    Booking booking =
        new Booking(
            UUID.randomUUID().toString(),
            eventType,
            startsAt,
            startsAt.plusSeconds(eventType.durationMinutes() * 60L),
            name,
            email,
            comment);
    if (!bookings.saveIfFree(booking)) {
      return ResponseEntity.status(HttpStatus.CONFLICT)
          .body(new ApiError("slot_taken", "Это время уже занято, выберите другое", null));
    }
    return ResponseEntity.status(HttpStatus.CREATED).body(booking);
  }

  private static ResponseEntity<ApiError> invalid(Map<String, String> fields) {
    return ResponseEntity.badRequest().body(ApiError.validation(fields));
  }

  private static Instant parseInstant(Object value) {
    if (!(value instanceof String s)) {
      return null;
    }
    try {
      return Instant.parse(s);
    } catch (DateTimeParseException e) {
      return null;
    }
  }
}
