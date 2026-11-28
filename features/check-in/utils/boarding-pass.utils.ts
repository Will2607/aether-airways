import { BOARDING_STARTS_MINUTES_BEFORE } from "@/features/check-in/constants";
import type { BoardingPass, BoardingGroup, CheckInRequest, CheckInResult } from "@/features/check-in/types";
import type { FlightLeg } from "@/features/flights/types";
import type { StoredBooking } from "@/features/trips/types";

/** A stored pass may predate per-segment generation. */
type PersistedBoardingPass = Omit<BoardingPass, "id" | "segmentIndex" | "segmentCount"> & Partial<Pick<BoardingPass, "id" | "segmentIndex" | "segmentCount">>;

export interface ReconcilableCheckIn extends Omit<CheckInResult, "boardingPasses"> {
  boardingPasses: PersistedBoardingPass[];
}

/* ── Deterministic helpers (no Math.random) ──────────────────────────────── */

function charSum(str: string): number {
  return str.split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
}

function deterministicPick<T>(arr: readonly T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length]!;
}

const GATES:      readonly string[]       = ["A12","A18","B06","B14","C08","C21","D03","D17","E01","E09"];
const TERMINALS:  readonly string[]       = ["T1", "T2", "T3"];
const GROUPS:     readonly BoardingGroup[] = ["A", "B", "C", "D"];

/* ── Time helpers ────────────────────────────────────────────────────────── */

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})/;

/** Wall-clock "HH:MM" from a naive flight timestamp, without applying a timezone offset. */
function extractHHMM(isoOrTime: string): string {
  const clock = /T(\d{2}:\d{2})/.exec(isoOrTime);
  if (clock?.[1]) return clock[1];
  return isoOrTime.slice(0, 5);
}

function computeBoardingTime(departureIso: string): string {
  const [hourText, minuteText] = extractHHMM(departureIso).split(":");
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return "TBD";

  const total = hour * 60 + minute - BOARDING_STARTS_MINUTES_BEFORE;
  const wrapped = ((total % (24 * 60)) + 24 * 60) % (24 * 60);
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
}

function segmentDepartureDate(leg: FlightLeg, canonicalDate: string): string {
  const prefix = leg.departureAt.slice(0, 10);
  return DATE_ONLY.test(prefix) ? prefix : canonicalDate;
}

export function boardingPassId(
  bookingRef: string,
  passengerId: string,
  segmentIndex: number
): string {
  return `${bookingRef}:${passengerId}:${segmentIndex}`;
}

function passKey(passengerId: string, segmentIndex: number): string {
  return `${passengerId}:${segmentIndex}`;
}

/* ── Boarding pass generation ────────────────────────────────────────────── */

export function generateBoardingPass(
  booking:        StoredBooking,
  passengerId:    string,
  segmentIndex:   number,
  sequenceNumber: number,
  checkedInAt:    string
): BoardingPass {
  const legs        = booking.selection.flight.legs;
  const leg         = legs[segmentIndex] ?? legs[0]!;
  const paxIdx      = Number(passengerId);
  const passenger   = booking.passengers.passengers[paxIdx]!;
  // Seat selections are not stored per segment. Apply one only when this
  // is the sole segment; later segments stay unassigned.
  const seatEntry   = segmentIndex === 0
    ? booking.seats.selections.find((seat) => seat.passengerId === passengerId)
    : undefined;

  const refSeed  = charSum(booking.bookingRef);
  const paxSeed  = refSeed + paxIdx + segmentIndex * 17;

  const gate      = deterministicPick(GATES, paxSeed);
  const terminal  = deterministicPick(TERMINALS, refSeed + segmentIndex);
  const group     = deterministicPick(GROUPS, paxIdx);

  const passengerName = `${passenger.lastName.toUpperCase()}/${passenger.firstName.toUpperCase()}`;
  const seat = seatEntry?.seatLabel ?? "Not assigned";
  const barcodeValue = `AE${booking.bookingRef}P${passengerId}S${segmentIndex}${seat.replace(/\s/g, "")}`;

  return {
    id:               boardingPassId(booking.bookingRef, passengerId, segmentIndex),
    bookingReference: booking.bookingRef,
    passengerId,
    segmentIndex,
    segmentCount:     legs.length,
    passengerName,
    flightNumber:     leg.flightNumber,
    origin:           leg.origin.code,
    destination:      leg.destination.code,
    originCity:       leg.origin.city,
    destinationCity:  leg.destination.city,
    departureDate:    segmentDepartureDate(leg, booking.selection.searchContext.departureDate),
    boardingTime:     computeBoardingTime(leg.departureAt),
    departureTime:    extractHHMM(leg.departureAt),
    gate,
    terminal,
    seat,
    boardingGroup:    group,
    sequenceNumber,
    barcodeValue,
    checkedInAt,
    status:           "confirmed",
  };
}

function checkedInPassengerIds(result: ReconcilableCheckIn, booking: StoredBooking): string[] {
  const present = new Set(result.boardingPasses.map((pass) => pass.passengerId));
  const ordered = booking.passengers.passengers
    .map((_, index) => String(index))
    .filter((id) => present.has(id));

  for (const pass of result.boardingPasses) {
    if (!ordered.includes(pass.passengerId)) ordered.push(pass.passengerId);
  }
  return ordered;
}

function resolveSegmentIndex(pass: PersistedBoardingPass, legs: readonly FlightLeg[]): number {
  if (
    typeof pass.segmentIndex === "number" &&
    pass.segmentIndex >= 0 &&
    pass.segmentIndex < legs.length &&
    pass.flightNumber === legs[pass.segmentIndex]?.flightNumber
  ) {
    return pass.segmentIndex;
  }

  const byFlight = legs.findIndex((leg) => leg.flightNumber === pass.flightNumber);
  return byFlight >= 0 ? byFlight : 0;
}

/**
 * Fills missing per-segment passes for an existing check-in.
 * Passes that already match a booked segment are kept, including their seat and barcode.
 * Running this again does not create duplicates.
 */
export function reconcileBoardingPasses(
  result:  ReconcilableCheckIn,
  booking: StoredBooking
): CheckInResult {
  const legs = booking.selection.flight.legs;
  if (legs.length === 0) {
    return { ...result, boardingPasses: [] };
  }

  const segmentCount = legs.length;
  const kept = new Map<string, PersistedBoardingPass>();

  for (const pass of result.boardingPasses) {
    const segmentIndex = resolveSegmentIndex(pass, legs);
    const leg = legs[segmentIndex];
    if (!leg || pass.flightNumber !== leg.flightNumber) continue;

    const key = passKey(pass.passengerId, segmentIndex);
    if (!kept.has(key)) kept.set(key, pass);
  }

  const boardingPasses: BoardingPass[] = [];
  let sequenceNumber = 1;

  for (const passengerId of checkedInPassengerIds(result, booking)) {
    for (let segmentIndex = 0; segmentIndex < segmentCount; segmentIndex += 1) {
      const existing = kept.get(passKey(passengerId, segmentIndex));
      const pass = existing
        ? {
            ...existing,
            id: existing.id && existing.id.length > 0
              ? existing.id
              : boardingPassId(result.bookingRef, passengerId, segmentIndex),
            segmentIndex,
            segmentCount,
            sequenceNumber,
          }
        : generateBoardingPass(
            booking,
            passengerId,
            segmentIndex,
            sequenceNumber,
            result.checkedInAt
          );

      boardingPasses.push({ ...pass, sequenceNumber, segmentCount });
      sequenceNumber += 1;
    }
  }

  return {
    bookingRef:  result.bookingRef,
    checkedInAt: result.checkedInAt,
    boardingPasses,
  };
}

export function boardingPassesChanged(
  previous: ReconcilableCheckIn,
  next: CheckInResult
): boolean {
  return JSON.stringify(previous.boardingPasses) !== JSON.stringify(next.boardingPasses);
}

/* ── Mock processing ─────────────────────────────────────────────────────── */

const MOCK_LATENCY_MS = 1500;

/** One pass per selected passenger and booked segment, in itinerary order. */
export function buildCheckInResult(
  request:     CheckInRequest,
  booking:     StoredBooking,
  checkedInAt: string
): CheckInResult {
  const selected = new Set(request.selectedPassengers);
  const passengerIds = booking.passengers.passengers
    .map((_, index) => String(index))
    .filter((id) => selected.has(id));

  const boardingPasses = passengerIds.flatMap((passengerId) =>
    booking.selection.flight.legs.map((_, segmentIndex) =>
      generateBoardingPass(
        booking,
        passengerId,
        segmentIndex,
        0,
        checkedInAt
      )
    )
  ).map((pass, index) => ({ ...pass, sequenceNumber: index + 1 }));

  return {
    bookingRef: booking.bookingRef,
    checkedInAt,
    boardingPasses,
  };
}

/**
 * Simulates the check-in processing with a fixed latency.
 * Generates deterministic boarding passes. No Math.random() used.
 *
 * LIMITATION: No airline PNR integration. Boarding passes are visual mocks only.
 */
export async function processCheckIn(
  request: CheckInRequest,
  booking:  StoredBooking
): Promise<CheckInResult> {
  await new Promise<void>((resolve) => setTimeout(resolve, MOCK_LATENCY_MS));
  return buildCheckInResult(request, booking, new Date().toISOString());
}
