import { describe, expect, it } from "vitest";
import { applyFilters, getDeparturePeriod } from "@/features/flights/utils/flight.utils";
import type { Fare, FlightActiveFilters, FlightResult } from "@/features/flights/types";

const openFilters: FlightActiveFilters = {
  stops: [],
  maxPrice: null,
  departurePeriods: [],
};

function fare(id: string, amount: number, cabin: Fare["brand"]["cabinClass"], available = true): Fare {
  return {
    id,
    brand: {
      id,
      name: id,
      cabinClass: cabin,
      isRefundable: false,
      isChangeable: false,
      changeFeeUsd: null,
      baggage: { carryOn: null, checked: null },
      highlights: [],
    },
    price: { amount, currency: "USD" },
    seatsAvailable: 4,
    isAvailable: available,
  };
}

function flight(
  id: string,
  departureAt: string,
  options: { stopCount?: number; amount?: number; arrivalAt?: string } = {}
): FlightResult {
  const stopCount = options.stopCount ?? 0;
  return {
    id,
    stopCount,
    totalDurationMinutes: 100,
    tags: [],
    fares: [fare(`${id}-eco`, options.amount ?? 100, "economy")],
    legs: [
      {
        id: `${id}-1`,
        flightNumber: id,
        aircraft: { code: "320", name: "Airbus A320" },
        origin: { code: "BOG", name: "Bogota", city: "Bogota", country: "CO" },
        destination: { code: stopCount > 0 ? "MDE" : "MIA", name: "Stop", city: "Stop", country: "CO" },
        departureAt,
        arrivalAt: options.arrivalAt ?? departureAt,
        durationMinutes: 60,
        isCodeshare: false,
      },
    ],
  };
}

describe("getDeparturePeriod", () => {
  it.each([
    ["2026-12-16T00:00:00", "morning"],
    ["2026-12-16T11:59:00", "morning"],
    ["2026-12-16T12:00:00", "afternoon"],
    ["2026-12-16T17:59:00", "afternoon"],
    ["2026-12-16T18:00:00", "evening"],
  ] as const)("classifies %s as %s", (departureAt, period) => {
    expect(getDeparturePeriod(departureAt)).toBe(period);
  });
});

describe("applyFilters", () => {
  const direct = flight("AE101", "2026-12-16T06:00:00", { amount: 200 });
  const connection = flight("AE201", "2026-12-16T14:00:00", { stopCount: 1, amount: 150 });
  const evening = flight("AE105", "2026-12-16T18:30:00", { amount: 300 });
  const flights = [direct, connection, evening];

  it("returns every flight when no filter is active", () => {
    expect(applyFilters(flights, openFilters)).toEqual(flights);
  });

  it("keeps direct flights", () => {
    expect(applyFilters(flights, { ...openFilters, stops: [0] }).map((item) => item.id)).toEqual(["AE101", "AE105"]);
  });

  it("keeps connecting flights", () => {
    expect(applyFilters(flights, { ...openFilters, stops: [1] }).map((item) => item.id)).toEqual(["AE201"]);
  });

  it("keeps a flight whose cheapest fare equals the maximum price", () => {
    expect(applyFilters(flights, { ...openFilters, maxPrice: 200 }).map((item) => item.id)).toEqual(["AE101", "AE201"]);
  });

  it("drops a flight above the maximum price", () => {
    expect(applyFilters(flights, { ...openFilters, maxPrice: 199 }).map((item) => item.id)).toEqual(["AE201"]);
  });

  it("uses the cheapest fare of any cabin, not the requested cabin", () => {
    const mixed = flight("AE103", "2026-12-16T10:00:00");
    mixed.fares = [
      fare("eco", 100, "economy"),
      fare("biz", 900, "business"),
    ];

    expect(applyFilters([mixed], { ...openFilters, maxPrice: 100 })).toHaveLength(1);
    expect(applyFilters([mixed], { ...openFilters, maxPrice: 99 })).toHaveLength(0);
  });

  it("filters by departure period", () => {
    expect(applyFilters(flights, { ...openFilters, departurePeriods: ["morning", "evening"] }).map((item) => item.id)).toEqual([
      "AE101",
      "AE105",
    ]);
  });

  it("applies stops, price and period together", () => {
    const matched = applyFilters(flights, {
      stops: [0],
      maxPrice: 200,
      departurePeriods: ["morning"],
    });
    expect(matched.map((item) => item.id)).toEqual(["AE101"]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(applyFilters(flights, { ...openFilters, stops: [2] })).toEqual([]);
  });

  it("returns an empty list for an empty input", () => {
    expect(applyFilters([], { ...openFilters, stops: [0] })).toEqual([]);
  });

  it("does not mutate the original array", () => {
    const original = [...flights];
    const filtered = applyFilters(flights, { ...openFilters, stops: [0] });

    expect(filtered).not.toBe(flights);
    expect(flights).toEqual(original);
  });
});
