import { afterEach, describe, expect, it, vi } from "vitest";
import { MOCK_FLIGHTS } from "@/features/flights/mocks/flights.mock";
import { searchFlights } from "@/features/flights/services/flight-search.service";
import type { FlightSearchParams } from "@/features/flights/types";

const RANDOM = 0.25;
const NOW = new Date("2026-12-01T15:00:00.000Z");
const DATE = "2026-12-16";

function params(overrides: Partial<FlightSearchParams> = {}): FlightSearchParams {
  return {
    origin: "BOG",
    destination: "MIA",
    departureDate: DATE,
    passengers: 1,
    adults: 1,
    children: 0,
    infants: 0,
    cabinClass: "economy",
    tripType: "one_way",
    ...overrides,
  };
}

async function runSearch(search: FlightSearchParams) {
  const pending = searchFlights(search);
  await vi.advanceTimersByTimeAsync(600 + RANDOM * 400);
  return pending;
}

describe("searchFlights", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("returns BOG to MIA flights on the requested date", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    vi.spyOn(Math, "random").mockReturnValue(RANDOM);
    const snapshot = JSON.stringify(MOCK_FLIGHTS);

    const result = await runSearch(params());

    expect(result.currency).toBe("USD");
    expect(result.totalResults).toBe(result.outbound.length);
    expect(result.outbound).toHaveLength(5);
    expect(result.outbound.filter((flight) => flight.stopCount === 0).map((flight) => flight.legs[0]?.flightNumber)).toEqual([
      "AE 101",
      "AE 103",
      "AE 105",
    ]);
    expect(result.outbound.filter((flight) => flight.stopCount > 0).map((flight) => flight.id.split("-")[0])).toEqual([
      "AE201",
      "AE203",
    ]);
    const delayMs = 600 + RANDOM * 400;
    expect(result.searchId).toBe(`mock-${NOW.getTime() + delayMs}-${RANDOM.toString(36).slice(2, 8)}`);
    expect(result.inbound).toBeUndefined();
    expect(JSON.stringify(MOCK_FLIGHTS)).toBe(snapshot);
  });

  it("matches the route without regard to letter case", async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(RANDOM);

    const result = await runSearch(params({ origin: "bog", destination: "mia" }));

    expect(result.totalResults).toBe(5);
  });

  it("returns an empty list for an unsupported route", async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(RANDOM);

    const result = await runSearch(params({ origin: "JFK", destination: "LAX" }));

    expect(result.outbound).toEqual([]);
    expect(result.totalResults).toBe(0);
    expect(result.currency).toBe("USD");
  });

  it("stamps the requested date on every segment and keeps the clock time", async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(RANDOM);

    const result = await runSearch(params());
    const direct = result.outbound.find((flight) => flight.legs[0]?.flightNumber === "AE 101");
    const connection = result.outbound.find((flight) => flight.legs[0]?.flightNumber === "AE 211");

    expect(direct?.legs[0]).toMatchObject({
      departureAt: "2026-12-16T06:00:00",
      arrivalAt: "2026-12-16T09:20:00",
    });
    expect(connection?.legs.map((leg) => [leg.departureAt, leg.arrivalAt])).toEqual([
      ["2026-12-16T08:00:00", "2026-12-16T09:10:00"],
      ["2026-12-16T11:20:00", "2026-12-16T15:10:00"],
    ]);
    expect(result.outbound.every((flight) =>
      flight.legs.every((leg) => leg.departureAt.startsWith(DATE) && leg.arrivalAt.startsWith(DATE))
    )).toBe(true);
    expect(MOCK_FLIGHTS[0]?.legs[0]?.departureAt).toBe("2026-08-15T06:00:00");
  });

  it("does not build a return itinerary for a round trip", async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(RANDOM);

    const result = await runSearch(params({
      tripType: "round_trip",
      returnDate: "2026-12-23",
    }));

    expect(result.inbound).toBeUndefined();
    expect(result.outbound.every((flight) => flight.legs[0]?.origin.code === "BOG")).toBe(true);
  });
});
