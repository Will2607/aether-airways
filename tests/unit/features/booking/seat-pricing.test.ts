import { describe, expect, it } from "vitest";
import { computeSeatFees } from "@/features/booking/utils/seat.utils";
import type { PassengerSeatSelection } from "@/features/booking/types";

function seat(passengerId: string, seatId: string, amount: number): PassengerSeatSelection {
  return {
    passengerId,
    passengerLabel: `Passenger ${passengerId}`,
    seatId,
    seatLabel: seatId,
    price: { amount, currency: "USD" },
  };
}

describe("computeSeatFees", () => {
  it("returns zero when no seat is selected", () => {
    expect(computeSeatFees([])).toBe(0);
  });

  it("treats a free seat as a zero fee", () => {
    expect(computeSeatFees([seat("0", "14A", 0)])).toBe(0);
  });

  it("returns the price of a paid seat", () => {
    expect(computeSeatFees([seat("0", "1A", 45)])).toBe(45);
  });

  it("sums fees for several passengers", () => {
    const selections = [seat("0", "1A", 45), seat("1", "1B", 20), seat("2", "12C", 15)];
    expect(computeSeatFees(selections)).toBe(80);
  });

  it("sums mixed free and paid seats", () => {
    const selections = [seat("0", "14A", 0), seat("1", "1A", 45), seat("2", "16F", 0)];
    expect(computeSeatFees(selections)).toBe(45);
  });

  it("drops a fee when that selection is removed from the list", () => {
    const selected = [seat("0", "1A", 45), seat("1", "14B", 0)];
    const afterRemoval = selected.filter((item) => item.seatId !== "1A");

    expect(computeSeatFees(selected)).toBe(45);
    expect(computeSeatFees(afterRemoval)).toBe(0);
  });

  it("uses the replacement price when the caller swaps a seat", () => {
    const original = [seat("0", "14A", 0)];
    const replaced = [seat("0", "1A", 45)];

    expect(computeSeatFees(original)).toBe(0);
    expect(computeSeatFees(replaced)).toBe(45);
  });
});
