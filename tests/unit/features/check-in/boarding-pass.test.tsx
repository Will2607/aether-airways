import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { CHECKINS_STORAGE_KEY } from "@/features/check-in/constants";
import { BoardingPassesPage } from "@/features/check-in/components/boarding-passes-page";
import {
  buildCheckInResult,
  reconcileBoardingPasses,
} from "@/features/check-in/utils/boarding-pass.utils";
import type { ReconcilableCheckIn } from "@/features/check-in/utils/boarding-pass.utils";
import { bookingsService } from "@/features/trips/services/bookings.service";
import { BOOKINGS_STORAGE_KEY } from "@/features/trips/constants";
import type { StoredBooking } from "@/features/trips/types";
import type { FlightLeg } from "@/features/flights/types";
import type { PassengerDetails, PassengerSeatSelection } from "@/features/booking/types";

const DEPARTURE = "2026-12-16";
const CHECKED_IN_AT = "2026-11-28T16:00:00.000Z";

function airport(code: string, city: string) {
  return { code, name: city, city, country: code === "MIA" ? "US" : "CO" };
}

function leg(
  flightNumber: string,
  origin: string,
  destination: string,
  departureTime: string,
  arrivalTime: string
): FlightLeg {
  return {
    id: flightNumber,
    flightNumber,
    aircraft: { code: "320", name: "Airbus A320" },
    origin: airport(origin, origin),
    destination: airport(destination, destination),
    departureAt: `${DEPARTURE}T${departureTime}:00`,
    arrivalAt: `${DEPARTURE}T${arrivalTime}:00`,
    durationMinutes: 70,
    isCodeshare: false,
  };
}

const directLeg = leg("AE 305", "BOG", "MIA", "08:00", "12:00");
const bogMde = leg("AE 211", "BOG", "MDE", "08:00", "09:10");
const mdeMia = leg("AE 511", "MDE", "MIA", "11:20", "15:10");

function passenger(firstName: string, lastName: string): PassengerDetails {
  return {
    passengerType: "adult",
    title: "mr",
    firstName,
    lastName,
    dateOfBirth: "1990-01-01",
    gender: "male",
    nationality: "CO",
    documentType: "passport",
    documentNumber: "X",
    documentExpiry: "2030-01-01",
  };
}

function seat(passengerId: string, seatLabel: string): PassengerSeatSelection {
  return {
    passengerId,
    passengerLabel: `Passenger ${passengerId}`,
    seatId: seatLabel,
    seatLabel,
    price: { amount: 0, currency: "USD" },
  };
}

function makeBooking(
  legs: FlightLeg[],
  passengers: PassengerDetails[],
  seats: PassengerSeatSelection[] = []
): StoredBooking {
  return {
    bookingRef: "AE46SE",
    confirmedAt: "2026-11-28T15:00:00.000Z",
    status: "confirmed",
    grandTotal: 420,
    payment: { method: "card", brand: "visa", last4: "4242", holder: "Ricardo Leon" },
    selection: {
      flight: {
        id: "itinerary",
        totalDurationMinutes: 430,
        stopCount: Math.max(0, legs.length - 1),
        tags: [],
        fares: [],
        legs,
      },
      searchContext: {
        origin: "BOG",
        destination: "MIA",
        departureDate: DEPARTURE,
        cabin: "economy",
        passengers: { adults: passengers.length, children: 0, infants: 0 },
        tripType: "one_way",
      },
    },
    passengers: {
      contact: { email: "ricardo@example.com", countryCode: "+57", phone: "3000000000" },
      passengers,
      savedAt: "2026-11-28T15:00:00.000Z",
    },
    seats: { savedAt: "2026-11-28T15:00:00.000Z", selections: seats, totalSeatFee: 0 },
  } as StoredBooking;
}

function checkInFor(booking: StoredBooking, selected = booking.passengers.passengers.map((_, index) => String(index))) {
  return buildCheckInResult(
    { bookingRef: booking.bookingRef, selectedPassengers: selected },
    booking,
    CHECKED_IN_AT
  );
}

function legacyFirstSegment(booking: StoredBooking): ReconcilableCheckIn {
  const generated = checkInFor(makeBooking([bogMde], booking.passengers.passengers, booking.seats.selections));
  const first = generated.boardingPasses[0]!;
  return {
    bookingRef: booking.bookingRef,
    checkedInAt: CHECKED_IN_AT,
    boardingPasses: [{
      bookingReference: first.bookingReference,
      passengerId: first.passengerId,
      passengerName: first.passengerName,
      flightNumber: first.flightNumber,
      origin: first.origin,
      destination: first.destination,
      originCity: first.originCity,
      destinationCity: first.destinationCity,
      departureDate: first.departureDate,
      boardingTime: first.boardingTime,
      departureTime: first.departureTime,
      gate: "A12",
      terminal: "T1",
      seat: "14A",
      boardingGroup: first.boardingGroup,
      sequenceNumber: 1,
      barcodeValue: "LEGACY-BARCODE",
      checkedInAt: first.checkedInAt,
      status: "confirmed",
    }],
  };
}

describe("boarding pass generation", () => {
  it("creates one pass for one passenger on a direct flight", () => {
    const booking = makeBooking([directLeg], [passenger("Ricardo", "Leon")], [seat("0", "14A")]);
    const result = checkInFor(booking);

    expect(result.boardingPasses).toHaveLength(1);
    expect(result.boardingPasses[0]).toMatchObject({
      origin: "BOG",
      destination: "MIA",
      flightNumber: "AE 305",
      departureDate: DEPARTURE,
      departureTime: "08:00",
      boardingTime: "07:30",
      seat: "14A",
      passengerName: "LEON/RICARDO",
    });
  });

  it("creates one pass per segment for a connecting itinerary", () => {
    const booking = makeBooking([bogMde, mdeMia], [passenger("Ricardo", "Leon")], [seat("0", "14A")]);
    const result = checkInFor(booking);

    expect(result.boardingPasses.map((pass) => pass.flightNumber)).toEqual(["AE 211", "AE 511"]);
    expect(result.boardingPasses[0]).toMatchObject({
      origin: "BOG",
      destination: "MDE",
      departureTime: "08:00",
      boardingTime: "07:30",
      seat: "14A",
      segmentIndex: 0,
      segmentCount: 2,
    });
    expect(result.boardingPasses[1]).toMatchObject({
      origin: "MDE",
      destination: "MIA",
      departureTime: "11:20",
      boardingTime: "10:50",
      seat: "Not assigned",
      segmentIndex: 1,
      segmentCount: 2,
    });
  });

  it("creates one pass per passenger on a direct flight", () => {
    const booking = makeBooking(
      [directLeg],
      [passenger("Ricardo", "Leon"), passenger("Ana", "Leon")],
      [seat("0", "14A"), seat("1", "14B")]
    );
    const result = checkInFor(booking);

    expect(result.boardingPasses).toHaveLength(2);
    expect(result.boardingPasses.map((pass) => pass.passengerName)).toEqual(["LEON/RICARDO", "LEON/ANA"]);
    expect(result.boardingPasses.map((pass) => pass.seat)).toEqual(["14A", "14B"]);
  });

  it("creates one pass per passenger per segment", () => {
    const booking = makeBooking(
      [bogMde, mdeMia],
      [passenger("Ricardo", "Leon"), passenger("Ana", "Leon")],
      [seat("0", "14A"), seat("1", "14B")]
    );
    const result = checkInFor(booking);

    expect(result.boardingPasses).toHaveLength(4);
    expect(result.boardingPasses.map((pass) => `${pass.passengerId}:${pass.segmentIndex}`)).toEqual([
      "0:0",
      "0:1",
      "1:0",
      "1:1",
    ]);
    expect(result.boardingPasses.map((pass) => pass.seat)).toEqual([
      "14A",
      "Not assigned",
      "14B",
      "Not assigned",
    ]);
  });

  it("assigns unique ids and mock barcodes", () => {
    const booking = makeBooking(
      [bogMde, mdeMia],
      [passenger("Ricardo", "Leon"), passenger("Ana", "Leon")],
      [seat("0", "14A")]
    );
    const result = checkInFor(booking);
    const ids = result.boardingPasses.map((pass) => pass.id);
    const barcodes = result.boardingPasses.map((pass) => pass.barcodeValue);

    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(barcodes).size).toBe(barcodes.length);
    expect(ids).toEqual(["AE46SE:0:0", "AE46SE:0:1", "AE46SE:1:0", "AE46SE:1:1"]);
    expect(result.boardingPasses.every((pass) => pass.barcodeValue.includes(`S${pass.segmentIndex}`))).toBe(true);
  });

  it("keeps the canonical departure date", () => {
    const booking = makeBooking([bogMde, mdeMia], [passenger("Ricardo", "Leon")]);
    const result = checkInFor(booking);

    expect(booking.selection.searchContext.departureDate).toBe(DEPARTURE);
    expect(result.boardingPasses.every((pass) => pass.departureDate === DEPARTURE)).toBe(true);
  });
});

describe("legacy boarding pass reconciliation", () => {
  it("adds the missing segment and keeps the original pass", () => {
    const booking = makeBooking([bogMde, mdeMia], [passenger("Ricardo", "Leon")], [seat("0", "14A")]);
    const legacy = legacyFirstSegment(booking);
    const reconciled = reconcileBoardingPasses(legacy, booking);

    expect(reconciled.checkedInAt).toBe(CHECKED_IN_AT);
    expect(reconciled.boardingPasses).toHaveLength(2);
    expect(reconciled.boardingPasses[0]).toMatchObject({
      flightNumber: "AE 211",
      seat: "14A",
      gate: "A12",
      terminal: "T1",
      barcodeValue: "LEGACY-BARCODE",
    });
    expect(reconciled.boardingPasses[1]).toMatchObject({
      flightNumber: "AE 511",
      origin: "MDE",
      destination: "MIA",
      seat: "Not assigned",
    });
    expect(booking.grandTotal).toBe(420);
  });

  it("is idempotent and ignores duplicate stored passes", () => {
    const booking = makeBooking([bogMde, mdeMia], [passenger("Ricardo", "Leon")], [seat("0", "14A")]);
    const legacy = legacyFirstSegment(booking);
    legacy.boardingPasses.push(legacy.boardingPasses[0]!);

    const once = reconcileBoardingPasses(legacy, booking);
    const twice = reconcileBoardingPasses(once, booking);

    expect(once.boardingPasses).toHaveLength(2);
    expect(twice).toEqual(once);
  });
});

describe("boarding pass confirmation", () => {
  beforeEach(() => {
    localStorage.removeItem(BOOKINGS_STORAGE_KEY);
    localStorage.removeItem(CHECKINS_STORAGE_KEY);
  });

  it("shows the full itinerary and every segment pass", () => {
    const booking = makeBooking([bogMde, mdeMia], [passenger("Ricardo", "Leon")], [seat("0", "14A")]);
    bookingsService.save(booking);
    const legacy = legacyFirstSegment(booking);
    localStorage.setItem(
      CHECKINS_STORAGE_KEY,
      JSON.stringify({ [booking.bookingRef]: legacy })
    );

    const firstView = render(<BoardingPassesPage bookingRef="AE46SE" />);

    expect(screen.getByText("2 boarding passes are ready.")).toBeInTheDocument();
    expect(screen.getByText(/BOG → MIA · Dec 16, 2026/)).toBeInTheDocument();
    expect(screen.getByText("Flight 1 of 2")).toBeInTheDocument();
    expect(screen.getByText("Flight 2 of 2")).toBeInTheDocument();
    expect(screen.getByText("AE 211")).toBeInTheDocument();
    expect(screen.getByText("AE 511")).toBeInTheDocument();
    const articles = screen.getAllByRole("article");
    expect(articles).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "Check-in complete!" }).closest("[class*='print:hidden']")).not.toBeNull();
    expect(screen.getByRole("button", { name: /print boarding passes/i }).closest("[class*='print:hidden']")).not.toBeNull();
    for (const article of articles) {
      expect(article).toHaveClass("boarding-pass");
      expect(article.querySelector(".boarding-pass-disclaimer")).toHaveTextContent(
        "Demo only — not a valid travel document"
      );
    }
    const bar = document.querySelector(".boarding-pass-barcode-bar");
    expect(bar).toBeInstanceOf(HTMLElement);
    expect((bar as HTMLElement).style.borderLeftStyle).toBe("solid");
    expect((bar as HTMLElement).style.backgroundColor).toBe("");
    expect(screen.getByRole("link", { name: /view flight status/i })).toHaveAttribute(
      "href",
      "/flight-status/AE211"
    );

    firstView.unmount();
    render(<BoardingPassesPage bookingRef="AE46SE" />);
    expect(screen.getAllByRole("article")).toHaveLength(2);

    const stored = JSON.parse(localStorage.getItem(CHECKINS_STORAGE_KEY) ?? "{}") as {
      AE46SE: { boardingPasses: { barcodeValue: string }[] };
    };
    expect(stored.AE46SE.boardingPasses).toHaveLength(2);
    expect(stored.AE46SE.boardingPasses[0]?.barcodeValue).toBe("LEGACY-BARCODE");
  });

  it("uses the singular message for a direct flight", () => {
    const booking = makeBooking([directLeg], [passenger("Ricardo", "Leon")], [seat("0", "14A")]);
    bookingsService.save(booking);
    localStorage.setItem(
      CHECKINS_STORAGE_KEY,
      JSON.stringify({ [booking.bookingRef]: checkInFor(booking) })
    );

    render(<BoardingPassesPage bookingRef="AE46SE" />);
    expect(screen.getByText("Your boarding pass is ready.")).toBeInTheDocument();
    expect(screen.getByText("Flight 1 of 1")).toBeInTheDocument();
    expect(screen.getByText(/BOG → MIA · Dec 16, 2026/)).toBeInTheDocument();
  });
});
