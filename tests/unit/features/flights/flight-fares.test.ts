import { describe, expect, it } from "vitest";
import { getCheapestFare, getCheapestPrice } from "@/features/flights/utils/flight.utils";
import type { Fare, FlightResult } from "@/features/flights/types";

function fare(
  id: string,
  amount: number,
  cabin: Fare["brand"]["cabinClass"],
  available = true
): Fare {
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
    seatsAvailable: available ? 4 : 0,
    isAvailable: available,
  };
}

function flight(fares: Fare[]): FlightResult {
  return {
    id: "AE101",
    totalDurationMinutes: 60,
    stopCount: 0,
    tags: [],
    fares,
    legs: [],
  };
}

describe("getCheapestFare", () => {
  it("returns the only fare", () => {
    const only = fare("saver", 199, "economy");
    expect(getCheapestFare([only])?.id).toBe("saver");
  });

  it("returns the cheapest available fare", () => {
    const fares = [fare("flex", 329, "economy"), fare("saver", 199, "economy"), fare("biz", 899, "business")];
    expect(getCheapestFare(fares)?.id).toBe("saver");
  });

  it("keeps the later fare when prices are equal", () => {
    const fares = [fare("first", 200, "economy"), fare("second", 200, "economy")];
    expect(getCheapestFare(fares)?.id).toBe("second");
  });

  it("limits the choice to the requested cabin", () => {
    const fares = [fare("saver", 149, "economy"), fare("biz", 899, "business"), fare("elite", 700, "business")];
    expect(getCheapestFare(fares, "business")?.id).toBe("elite");
    expect(getCheapestFare(fares, "first")).toBeNull();
  });

  it("ignores an unavailable fare even when it is cheaper", () => {
    const fares = [fare("closed", 50, "economy", false), fare("open", 199, "economy")];
    expect(getCheapestFare(fares)?.id).toBe("open");
  });

  it("returns null when no fare is available", () => {
    expect(getCheapestFare([])).toBeNull();
    expect(getCheapestFare([fare("closed", 50, "economy", false)])).toBeNull();
  });
});

describe("getCheapestPrice", () => {
  it("returns the selected amount", () => {
    expect(getCheapestPrice(flight([fare("saver", 149, "economy")]))).toBe(149);
  });

  it("returns Infinity when the cabin has no available fare", () => {
    expect(getCheapestPrice(flight([fare("saver", 149, "economy")]), "first")).toBe(Number.POSITIVE_INFINITY);
  });
});
