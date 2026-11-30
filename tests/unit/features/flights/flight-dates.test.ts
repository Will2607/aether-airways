import { describe, expect, it } from "vitest";
import { formatDuration, formatShortDate, formatTime, injectDate } from "@/features/flights/utils/flight.utils";
import type { FlightResult } from "@/features/flights/types";

function itinerary(): FlightResult {
  return {
    id: "AE203-20260815",
    totalDurationMinutes: 430,
    stopCount: 1,
    tags: [],
    fares: [],
    legs: [
      {
        id: "leg-1",
        flightNumber: "AE 211",
        aircraft: { code: "320", name: "Airbus A320" },
        origin: { code: "BOG", name: "Bogota", city: "Bogota", country: "CO" },
        destination: { code: "MDE", name: "Medellin", city: "Medellin", country: "CO" },
        departureAt: "2026-08-15T08:00:00",
        arrivalAt: "2026-08-15T09:10:00",
        durationMinutes: 70,
        isCodeshare: false,
      },
      {
        id: "leg-2",
        flightNumber: "AE 511",
        aircraft: { code: "738", name: "Boeing 737" },
        origin: { code: "MDE", name: "Medellin", city: "Medellin", country: "CO" },
        destination: { code: "MIA", name: "Miami", city: "Miami", country: "US" },
        departureAt: "2026-08-15T11:20:00",
        arrivalAt: "2026-08-16T01:10:00",
        durationMinutes: 230,
        isCodeshare: false,
      },
    ],
  };
}

describe("injectDate", () => {
  it("stamps a direct flight and keeps its clock times", () => {
    const source = itinerary();
    source.legs = [source.legs[0]!];
    source.stopCount = 0;

    const dated = injectDate(source, "2026-12-16");

    expect(dated.id).toBe("AE203-20261216");
    expect(dated.legs[0]).toMatchObject({
      departureAt: "2026-12-16T08:00:00",
      arrivalAt: "2026-12-16T09:10:00",
    });
    expect(formatTime(dated.legs[0]!.departureAt)).toBe("08:00");
    expect(formatShortDate(dated.legs[0]!.departureAt)).toBe("Dec 16");
  });

  it("stamps every segment of a connection with the same date", () => {
    const dated = injectDate(itinerary(), "2026-12-16");

    expect(dated.legs.map((leg) => leg.departureAt.slice(0, 10))).toEqual(["2026-12-16", "2026-12-16"]);
    expect(dated.legs.map((leg) => leg.arrivalAt.slice(0, 10))).toEqual(["2026-12-16", "2026-12-16"]);
    expect(dated.legs.map((leg) => formatTime(leg.departureAt))).toEqual(["08:00", "11:20"]);
  });

  it("moves an overnight arrival onto the requested date", () => {
    const dated = injectDate(itinerary(), "2026-12-16");

    expect(dated.legs[1]?.arrivalAt).toBe("2026-12-16T01:10:00");
  });

  it("does not change the original itinerary", () => {
    const source = itinerary();
    const before = JSON.stringify(source);

    injectDate(source, "2027-01-15");

    expect(JSON.stringify(source)).toBe(before);
    expect(source.legs[1]?.arrivalAt).toBe("2026-08-16T01:10:00");
  });
});

describe("formatDuration", () => {
  it("formats whole hours and leftover minutes", () => {
    expect(formatDuration(120)).toBe("2h");
    expect(formatDuration(200)).toBe("3h 20m");
    expect(formatDuration(0)).toBe("0h");
  });
});
