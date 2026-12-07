import "@typespec/http";

using Http;

@service(#{ title: "Calendar API" })
@server("http://localhost:8080", "Local")
namespace Calendar;

model Health {
  status: "ok";
}

@route("/api/health")
interface HealthApi {
  @get check(): Health;
}

enum DurationMinutes {
  `15`: 15,
  `30`: 30,
}

model EventType {
  @pattern("^[a-z0-9]+(-[a-z0-9]+)*$")
  @maxLength(64)
  id: string;

  @maxLength(100)
  title: string;

  @maxLength(500)
  description?: string;

  durationMinutes: DurationMinutes;
}

@route("/api/event-types")
@tag("Guest")
interface EventTypesApi {
  @get list(): EventType[];
}

model Error {
  code: string;
  message: string;
  fields?: Record<string>;
}

model Created<T> {
  @statusCode _: 201;
  @body body: T;
}

@error
model BadRequest {
  @statusCode _: 400;
  @body body: Error;
}

@error
model NotFound {
  @statusCode _: 404;
  @body body: Error;
}

@error
model Conflict {
  @statusCode _: 409;
  @body body: Error;
}

@route("/api/admin/event-types")
@tag("Admin")
interface AdminEventTypesApi {
  @post create(@body eventType: EventType): Created<EventType> | BadRequest | Conflict;
}

model Slot {
  startsAt: utcDateTime;
  endsAt: utcDateTime;
}

@route("/api/event-types/{id}")
@tag("Guest")
interface EventTypeApi {
  @get get(@path id: string): EventType | NotFound;

  @route("slots")
  @get
  slots(@path id: string): Slot[] | NotFound;
}

model CreateBooking {
  eventTypeId: string;
  startsAt: utcDateTime;

  @maxLength(100)
  guestName: string;

  guestEmail: string;

  @maxLength(500)
  comment?: string;
}

model Booking {
  id: string;
  eventTypeId: string;
  eventType: EventType;
  startsAt: utcDateTime;
  endsAt: utcDateTime;
  guestName: string;
  guestEmail: string;
  comment?: string;
}

@route("/api/bookings")
@tag("Guest")
interface BookingsApi {
  @post create(@body booking: CreateBooking): Created<Booking> | BadRequest | NotFound | Conflict;
}

model Cancelled {
  @statusCode _: 204;
}

@route("/api/admin/bookings")
@tag("Admin")
interface AdminBookingsApi {
  @get list(): Booking[];

  @delete cancel(@path id: string): Cancelled | NotFound | Conflict;
}
