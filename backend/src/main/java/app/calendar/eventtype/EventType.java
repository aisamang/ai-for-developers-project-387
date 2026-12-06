package app.calendar.eventtype;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record EventType(String id, String title, String description, int durationMinutes) {}
