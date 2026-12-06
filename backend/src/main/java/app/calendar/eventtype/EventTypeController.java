package app.calendar.eventtype;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class EventTypeController {

  private static final Pattern SLUG = Pattern.compile("^[a-z0-9]+(-[a-z0-9]+)*$");

  private final EventTypeRepository repository;

  EventTypeController(EventTypeRepository repository) {
    this.repository = repository;
  }

  @GetMapping("/api/event-types")
  List<EventType> list() {
    return repository.findAll();
  }

  @PostMapping("/api/admin/event-types")
  ResponseEntity<?> create(@RequestBody Map<String, Object> body) {
    Map<String, String> fields = new LinkedHashMap<>();
    String id = text(body, "id", fields, 64, true);
    String title = text(body, "title", fields, 100, true);
    String description = text(body, "description", fields, 500, false);
    if (id != null && !SLUG.matcher(id).matches()) {
      fields.put("id", "Допустимы строчные латинские буквы, цифры и дефисы между ними");
    }
    Object duration = body.get("durationMinutes");
    if (!(duration instanceof Integer d) || (d != 15 && d != 30)) {
      fields.put("durationMinutes", "Длительность: 15 или 30 минут");
    }
    if (!fields.isEmpty()) {
      return ResponseEntity.badRequest().body(ApiError.validation(fields));
    }
    EventType eventType = new EventType(id, title, description, (Integer) duration);
    if (!repository.saveIfAbsent(eventType)) {
      return ResponseEntity.status(HttpStatus.CONFLICT)
          .body(new ApiError("event_type_exists", "Тип встречи с таким id уже существует", null));
    }
    return ResponseEntity.status(HttpStatus.CREATED).body(eventType);
  }

  private static String text(
      Map<String, Object> body,
      String name,
      Map<String, String> fields,
      int max,
      boolean required) {
    Object value = body.get(name);
    if (value == null) {
      if (required) {
        fields.put(name, "Обязательное поле");
      }
      return null;
    }
    if (!(value instanceof String s) || (required && s.isBlank())) {
      fields.put(name, "Обязательное текстовое поле");
      return null;
    }
    if (max > 0 && s.length() > max) {
      fields.put(name, "Не длиннее " + max + " символов");
      return null;
    }
    return s;
  }
}
