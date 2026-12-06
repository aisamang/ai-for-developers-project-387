package app.calendar.slot;

import app.calendar.eventtype.ApiError;
import app.calendar.eventtype.EventType;
import app.calendar.eventtype.EventTypeRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
class SlotController {

  private final EventTypeRepository eventTypes;
  private final SlotCalculator calculator;

  SlotController(EventTypeRepository eventTypes, SlotCalculator calculator) {
    this.eventTypes = eventTypes;
    this.calculator = calculator;
  }

  @GetMapping("/api/event-types/{id}")
  ResponseEntity<?> get(@PathVariable String id) {
    return eventTypes
        .findById(id)
        .<ResponseEntity<?>>map(ResponseEntity::ok)
        .orElseGet(this::notFound);
  }

  @GetMapping("/api/event-types/{id}/slots")
  ResponseEntity<?> slots(@PathVariable String id) {
    Optional<EventType> eventType = eventTypes.findById(id);
    if (eventType.isEmpty()) {
      return notFound();
    }
    List<Slot> slots = calculator.freeSlots(eventType.get().durationMinutes());
    return ResponseEntity.ok(slots);
  }

  private ResponseEntity<ApiError> notFound() {
    return ResponseEntity.status(HttpStatus.NOT_FOUND)
        .body(ApiError.of("not_found", "Тип встречи не найден"));
  }
}
