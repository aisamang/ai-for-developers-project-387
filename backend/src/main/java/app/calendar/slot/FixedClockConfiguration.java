package app.calendar.slot;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Profile;

/**
 * Фиксирует время сервера настройкой {@code calendar.fixed-now} (ISO-8601, например {@code
 * 2026-12-07T07:00:00Z}). Работает только в профилях dev и test; в продакшене настройка
 * игнорируется.
 */
@Configuration
@Profile({"dev", "test"})
@ConditionalOnProperty("calendar.fixed-now")
class FixedClockConfiguration {

  @Bean
  @Primary
  Clock fixedClock(@Value("${calendar.fixed-now}") String fixedNow) {
    return Clock.fixed(Instant.parse(fixedNow), ZoneOffset.UTC);
  }
}
