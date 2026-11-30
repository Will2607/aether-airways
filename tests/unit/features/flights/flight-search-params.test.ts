import { afterEach, describe, expect, it, vi } from "vitest";
import { parseUrlParams } from "@/features/flights/utils/flight.utils";

const NOW = new Date("2026-11-30T20:00:00.000Z");

describe("parseUrlParams", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("reads a complete one-way search", () => {
    const params = parseUrlParams({
      origin: "BOG",
      destination: "MIA",
      date: "2026-12-16",
      cabin: "economy",
      adults: "1",
      children: "0",
      infants: "0",
      tripType: "one_way",
    });

    expect(params).toMatchObject({
      origin: "BOG",
      destination: "MIA",
      departureDate: "2026-12-16",
      returnDate: undefined,
      adults: 1,
      children: 0,
      infants: 0,
      passengers: 1,
      cabinClass: "economy",
      tripType: "one_way",
    });
  });

  it("reads a round trip with adults, children and infants", () => {
    const params = parseUrlParams({
      origin: "MDE",
      destination: "MIA",
      date: "2026-12-16",
      returnDate: "2026-12-23",
      cabin: "business",
      adults: "2",
      children: "1",
      infants: "1",
      tripType: "round_trip",
    });

    expect(params).toMatchObject({
      departureDate: "2026-12-16",
      returnDate: "2026-12-23",
      adults: 2,
      children: 1,
      infants: 1,
      passengers: 4,
      cabinClass: "business",
      tripType: "round_trip",
    });
  });

  it("uses the first value when a query key is repeated", () => {
    const params = parseUrlParams({ origin: ["CTG", "BOG"], destination: "MIA", date: "2026-12-16" });
    expect(params.origin).toBe("CTG");
  });

  it("falls back when parameters are missing", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);

    const params = parseUrlParams({});

    expect(params.origin).toBe("BOG");
    expect(params.destination).toBe("MIA");
    expect(params.departureDate).toBe("2026-11-30");
    expect(params.returnDate).toBeUndefined();
    expect(params.adults).toBe(1);
    expect(params.children).toBe(0);
    expect(params.infants).toBe(0);
    expect(params.passengers).toBe(1);
    expect(params.cabinClass).toBe("economy");
    expect(params.tripType).toBe("one_way");
  });

  it("falls back for an unknown cabin and trip type", () => {
    const params = parseUrlParams({
      origin: "BOG",
      destination: "MIA",
      date: "2026-12-16",
      cabin: "yacht",
      tripType: "open_jaw",
    });

    expect(params.cabinClass).toBe("economy");
    expect(params.tripType).toBe("one_way");
  });

  it("accepts every supported cabin and trip type", () => {
    for (const cabin of ["economy", "premium_economy", "business", "first"] as const) {
      expect(parseUrlParams({ cabin }).cabinClass).toBe(cabin);
    }
    for (const tripType of ["one_way", "round_trip", "multi_city"] as const) {
      expect(parseUrlParams({ tripType }).tripType).toBe(tripType);
    }
  });

  it("does not repair invalid passenger counts", () => {
    const params = parseUrlParams({
      adults: "nope",
      children: "",
      infants: "-2",
    });

    expect(params.adults).toBeNaN();
    expect(params.children).toBeNaN();
    expect(params.infants).toBe(-2);
    expect(params.passengers).toBeNaN();
  });

  it("keeps a malformed airport code and date as provided", () => {
    const params = parseUrlParams({
      origin: "bogota",
      destination: "12",
      date: "16-12-2026",
      returnDate: "yesterday",
    });

    expect(params).toMatchObject({
      origin: "bogota",
      destination: "12",
      departureDate: "16-12-2026",
      returnDate: "yesterday",
    });
  });
});
