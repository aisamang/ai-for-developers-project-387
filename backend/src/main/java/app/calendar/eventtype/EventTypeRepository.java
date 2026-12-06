package app.calendar.eventtype;

import java.util.List;

public interface EventTypeRepository {

  List<EventType> findAll();

  java.util.Optional<EventType> findById(String id);

  void save(EventType eventType);

  /** Сохраняет Тип встречи, если id свободен; иначе возвращает false. */
  boolean saveIfAbsent(EventType eventType);
}
