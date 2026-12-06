package app.calendar.eventtype;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Repository;

@Repository
class InMemoryEventTypeRepository implements EventTypeRepository {

  private final Map<String, EventType> byId = new ConcurrentHashMap<>();

  @Override
  public List<EventType> findAll() {
    return byId.values().stream().sorted(java.util.Comparator.comparing(EventType::id)).toList();
  }

  @Override
  public java.util.Optional<EventType> findById(String id) {
    return java.util.Optional.ofNullable(byId.get(id));
  }

  @Override
  public void save(EventType eventType) {
    byId.put(eventType.id(), eventType);
  }

  @Override
  public boolean saveIfAbsent(EventType eventType) {
    return byId.putIfAbsent(eventType.id(), eventType) == null;
  }
}
