import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ItinerarySummary } from "@/features/booking/components/itinerary-summary";
import { TripDetailsHeader } from "@/features/trips/components/trip-details-header";
import { formatShortDate } from "@/features/flights/utils/flight.utils";
import { formatTripDate } from "@/features/trips/utils/trip.utils";
import { formatDate, formatDateOnly } from "@/shared/utils/format-date";
import type { BookingSelection } from "@/features/booking/types";
import type { StoredBooking } from "@/features/trips/types";

const DEPARTURE = "2026-12-16";

const selection = {
  flight: {
    id: "AE305-20261216",
    totalDurationMinutes: 180,
    stopCount: 0,
    tags: [],
    fares: [],
    legs: [
      {
        id: "leg-1",
        flightNumber: "AE305",
        aircraft: { code: "320", name: "Airbus A320" },
        origin: { code: "BOG", name: "El Dorado", city: "Bogota", country: "CO" },
        destination: { code: "MIA", name: "Miami International", city: "Miami", country: "US" },
        departureAt: `${DEPARTURE}T08:00:00`,
        arrivalAt: `${DEPARTURE}T12:00:00`,
        durationMinutes: 180,
        isCodeshare: false,
      },
    ],
  },
  fare: {
    id: "flex",
    seatsAvailable: 4,
    isAvailable: true,
    price: { amount: 200, currency: "USD" },
    brand: {
      id: "economy-flex",
      name: "Economy Flex",
      cabinClass: "economy",
      isRefundable: false,
      isChangeable: true,
      changeFeeUsd: null,
      baggage: { carryOn: null, checked: null },
      highlights: ["Seat selection"],
    },
  },
  searchContext: {
    origin: "BOG",
    destination: "MIA",
    departureDate: DEPARTURE,
    cabin: "economy",
    passengers: { adults: 1, children: 0, infants: 0 },
    tripType: "one_way",
  },
} as BookingSelection;

const trip = {
  bookingRef: "AE46SE",
  status: "confirmed",
  confirmedAt: "2026-11-28T15:00:00.000Z",
  selection,
} as StoredBooking;

describe("date-only departure formatting", () => {
  it("keeps the calendar day in UTC and UTC-5", () => {
    const options = { month: "short", day: "numeric", year: "numeric" } as const;
    expect(formatDateOnly(DEPARTURE, options)).toBe("Dec 16, 2026");
    expect(formatDate(DEPARTURE, "medium")).toBe("Dec 16, 2026");

    const shiftedInUtc5 = new Intl.DateTimeFormat("en-US", {
      ...options,
      timeZone: "America/Bogota",
    }).format(new Date(DEPARTURE));
    const stableInUtc = new Intl.DateTimeFormat("en-US", {
      ...options,
      timeZone: "UTC",
    }).format(new Date(`${DEPARTURE}T00:00:00.000Z`));

    expect(shiftedInUtc5).toBe("Dec 15, 2026");
    expect(stableInUtc).toBe("Dec 16, 2026");
    expect(formatTripDate(DEPARTURE)).toBe("Dec 16, 2026");
    expect(formatShortDate(DEPARTURE)).toBe("Dec 16");
  });
});

describe("departure dates across booking views", () => {
  it("shows the same departure day in My Trips and the itinerary", () => {
    const { unmount } = render(<TripDetailsHeader trip={trip} />);
    expect(screen.getByText("Dec 16, 2026")).toBeInTheDocument();
    expect(screen.queryByText("Dec 15, 2026")).not.toBeInTheDocument();
    unmount();

    render(<ItinerarySummary selection={selection} />);
    expect(screen.getByText("Dec 16")).toBeInTheDocument();
    expect(screen.queryByText("Dec 15")).not.toBeInTheDocument();
  });
});

describe("itinerary back link", () => {
  it("shows Back to results only during booking review", () => {
    const { unmount } = render(<ItinerarySummary selection={selection} />);
    expect(screen.queryByRole("link", { name: "Back to results" })).not.toBeInTheDocument();
    unmount();

    render(<ItinerarySummary selection={selection} showBackToResults />);
    expect(screen.getByRole("link", { name: "Back to results" })).toBeInTheDocument();
  });
});
