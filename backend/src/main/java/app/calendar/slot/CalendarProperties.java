package app.calendar.slot;

import java.time.LocalTime;
import java.time.ZoneId;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Настройки календаря Владельца (рабочие дни пн-пт). */
@ConfigurationProperties("calendar")
public record CalendarProperties(
    ZoneId timezone, LocalTime workStart, LocalTime workEnd, int slotStepMinutes, int windowDays) {}
