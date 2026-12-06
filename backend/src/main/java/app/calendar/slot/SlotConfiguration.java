package app.calendar.slot;

import java.time.Clock;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(CalendarProperties.class)
class SlotConfiguration {

  @Bean
  @ConditionalOnMissingBean
  Clock clock() {
    return Clock.systemUTC();
  }

  @Bean
  SlotCalculator slotCalculator(
      CalendarProperties properties, Clock clock, BookedIntervals bookedIntervals) {
    return new SlotCalculator(properties, clock, bookedIntervals);
  }
}
