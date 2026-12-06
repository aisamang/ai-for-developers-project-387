package app.calendar;

import app.calendar.eventtype.ApiError;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Единое место, где ошибки разбора запроса превращаются в тело ошибки контракта. */
@RestControllerAdvice
class ApiExceptionHandler {

  @ExceptionHandler(HttpMessageNotReadableException.class)
  ResponseEntity<ApiError> unreadable() {
    return ResponseEntity.badRequest().body(ApiError.validation(null));
  }
}
