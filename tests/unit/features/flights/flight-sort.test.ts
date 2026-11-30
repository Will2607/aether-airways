import { describe, expect, it } from "vitest";
import { sortFlights } from "@/features/flights/utils/flight.utils";
import type { Fare, FlightResult, FlightSortOption } from "@/features/flights/types";

function fare(amount: number, cabin: Fare["brand"]["cabinClass"] = "economy"): Fare {
  return {
    id: `fare-${amount}-${cabin}`,
    brand: {
      id: cabin,
      name: cabin,
      cabinClass: cabin,
      isRefundable: false,
      isChangeable: false,
      changeFeeUsd: null,
      baggage: { carryOn: null, checked: null },
      highlights: [],
    },
    price: { amount, currency: "USD" },
    seatsAvailable: 4,
    isAvailable: true,
  };
}

function flight(
  id: string,
  options: {
    price?: number;
    duration?: number;
    departureAt?: string;
    arrivalAt?: string;
    finalArrivalAt?: string;
  } = {}
): FlightResult {
  const departureAt = options.departureAt ?? "2026-12-16T08:00:00";
  const arrivalAt = options.arrivalAt ?? "2026-12-16T10:00:00";
  const legs = [
    {
      id: `${id}-1`,
      flightNumber: id,
      aircraft: { code: "320", name: "Airbus A320" },
      origin: { code: "BOG", name: "Bogota", city: "Bogota", country: "CO" },
      destination: { code: "MDE", name: "Medellin", city: "Medellin", country: "CO" },
      departureAt,
      arrivalAt,
      durationMinutes: 60,
      isCodeshare: false,
    },
  ];
  if (options.finalArrivalAt) {
    legs.push({
      ...legs[0]!,
      id: `${id}-2`,
      destination: { code: "MIA", name: "Miami", city: "Miami", country: "US" },
      departureAt: arrivalAt,
      arrivalAt: options.finalArrivalAt,
    });
  }
  return {
    id,
    legs,
    totalDurationMinutes: options.duration ?? 100,
    stopCount: legs.length - 1,
    tags: [],
    fares: [fare(options.price ?? 100)],
  };
}

function ids(flights: FlightResult[], sort: FlightSortOption): string[] {
  return sortFlights(flights, sort).map((item) => item.id);
}

describe("sortFlights", () => {
  it("sorts by the cheapest fare ascending", () => {
    const flights = [flight("high", { price: 300 }), flight("low", { price: 100 }), flight("mid", { price: 200 })];
    expect(ids(flights, "price_asc")).toEqual(["low", "mid", "high"]);
  });

  it("sorts price by the cheapest cabin on the flight", () => {
    const businessCheaper = flight("suite", { price: 900 });
    businessCheaper.fares = [fare(900, "economy"), fare(400, "business")];
    const economy = flight("saver", { price: 500 });

    expect(ids([economy, businessCheaper], "price_asc")).toEqual(["suite", "saver"]);
  });

  it("sorts by duration ascending", () => {
    const flights = [flight("long", { duration: 400 }), flight("short", { duration: 90 })];
    expect(ids(flights, "duration_asc")).toEqual(["short", "long"]);
  });

  it("sorts by the first departure time", () => {
    const flights = [
      flight("late", { departureAt: "2026-12-16T18:00:00" }),
      flight("early", { departureAt: "2026-12-16T06:00:00" }),
    ];
    expect(ids(flights, "departure_asc")).toEqual(["early", "late"]);
  });

  it("sorts by the arrival of the final segment", () => {
    const laterConnection = flight("later", {
      arrivalAt: "2026-12-16T09:00:00",
      finalArrivalAt: "2026-12-16T16:00:00",
    });
    const earlierConnection = flight("earlier", {
      arrivalAt: "2026-12-16T12:00:00",
      finalArrivalAt: "2026-12-16T14:00:00",
    });

    expect(ids([laterConnection, earlierConnection], "arrival_asc")).toEqual(["earlier", "later"]);
  });

  it("keeps the original order when the sort keys are equal", () => {
    const flights = [flight("first", { price: 200, duration: 120 }), flight("second", { price: 200, duration: 120 })];
    expect(ids(flights, "price_asc")).toEqual(["first", "second"]);
    expect(ids(flights, "duration_asc")).toEqual(["first", "second"]);
  });

  it("returns the only flight", () => {
    const only = flight("only");
    expect(ids([only], "price_asc")).toEqual(["only"]);
  });

  it("returns an empty list for an empty input", () => {
    expect(sortFlights([], "departure_asc")).toEqual([]);
  });

  it("does not mutate the original array", () => {
    const flights = [flight("b", { price: 20 }), flight("a", { price: 10 })];
    const snapshot = flights.map((item) => item.id);
    const sorted = sortFlights(flights, "price_asc");

    expect(sorted).not.toBe(flights);
    expect(flights.map((item) => item.id)).toEqual(snapshot);
    expect(sorted.map((item) => item.id)).toEqual(["a", "b"]);
  });
});
