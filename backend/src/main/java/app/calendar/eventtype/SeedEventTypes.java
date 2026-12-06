package app.calendar.eventtype;

import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/**
 * Начальные Типы встреч: в профилях dev и test всегда, в остальных — только при {@code
 * calendar.seed-event-types=true} (env {@code CALENDAR_SEED_EVENT_TYPES}).
 */
@Configuration
class SeedEventTypes {

  @Bean
  @Profile({"dev", "test"})
  ApplicationRunner devEventTypesSeeder(EventTypeRepository repository) {
    return args -> seed(repository);
  }

  @Bean
  @Profile("!dev & !test")
  @ConditionalOnProperty(name = "calendar.seed-event-types", havingValue = "true")
  ApplicationRunner optInEventTypesSeeder(EventTypeRepository repository) {
    return args -> seed(repository);
  }

  private static void seed(EventTypeRepository repository) {
    repository.save(new EventType("short", "Короткий звонок", "Быстрый вопрос", 15));
    repository.save(new EventType("long", "Длинный звонок", "Подробное обсуждение", 30));
  }
}
