import type { StoredBooking, BookingLookupInput, TripDisplayStatus } from "@/features/trips/types";
import { formatDate } from "@/shared/utils/format-date";

/* ── Status derivation ───────────────────────────────────────────────────── */

/**
 * Derives a display status from the stored booking.
 *
 * Rules:
 *  - status === "cancelled"         → "cancelled"
 *  - departure date < today         → "completed"
 *  - departure date >= today        → "upcoming"
 */
export function deriveTripDisplayStatus(booking: StoredBooking): TripDisplayStatus {
  if (booking.status === "cancelled") return "cancelled";

  const departureDay = calendarDayUtc(booking.selection.searchContext.departureDate);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

  return departureDay >= today ? "upcoming" : "completed";
}

/* ── Booking lookup ─────────────────────────────────────────────────────── */

/**
 * Locates a booking by reference + last name validation.
 *
 * Security: Always returns the same error message whether the ref or name is wrong.
 * This prevents enumeration attacks.
 */
export function lookupBooking(
  input: BookingLookupInput,
  bookings: StoredBooking[]
): StoredBooking | null {
  const ref      = input.bookingRef.trim().toUpperCase();
  const lastName = input.lastName.trim().toLowerCase().replace(/\s+/g, " ");

  const booking = bookings.find((b) => b.bookingRef === ref);
  if (!booking) return null;

  const hasMatch = booking.passengers.passengers.some(
    (p) => p.lastName.trim().toLowerCase() === lastName
  );

  return hasMatch ? booking : null;
}

/* ── Grouping ────────────────────────────────────────────────────────────── */

export interface GroupedTrips {
  upcoming:  StoredBooking[];
  completed: StoredBooking[];
  cancelled: StoredBooking[];
}

export function groupTripsByStatus(bookings: StoredBooking[]): GroupedTrips {
  const groups: GroupedTrips = { upcoming: [], completed: [], cancelled: [] };
  for (const booking of bookings) {
    groups[deriveTripDisplayStatus(booking)].push(booking);
  }
  return groups;
}

/* ── Formatters ─────────────────────────────────────────────────────────── */

/** UTC midnight of a YYYY-MM-DD calendar day, ignoring the host offset. */
function calendarDayUtc(isoDate: string): number {
  const [year, month, day] = isoDate.slice(0, 10).split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/** Format a date-only departure as "Aug 15, 2026". */
export function formatTripDate(isoDate: string): string {
  return formatDate(isoDate.slice(0, 10), "medium");
}

/** Format a datetime string as "Wed, Aug 15, 2026 · 06:30" */
export function formatTripDateTime(iso: string): string {
  const date = new Date(iso);
  const datePart = date.toLocaleDateString("en-US", {
    weekday: "short",
    month:   "short",
    day:     "numeric",
    year:    "numeric",
  });
  const timePart = date.toLocaleTimeString("en-US", {
    hour:   "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${datePart} · ${timePart}`;
}

/** Total passenger count from search context */
export function totalPassengers(booking: StoredBooking): number {
  const ctx = booking.selection.searchContext;
  return (ctx.passengers.adults ?? 0) + (ctx.passengers.children ?? 0) + (ctx.passengers.infants ?? 0);
}
