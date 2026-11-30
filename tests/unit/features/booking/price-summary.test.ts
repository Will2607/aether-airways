import { describe, expect, it } from "vitest";
import { AIRPORT_CHARGE_USD, TAX_RATE } from "@/features/booking/constants";
import { computePriceSummary } from "@/features/booking/utils/booking.utils";
import { computeSeatFees } from "@/features/booking/utils/seat.utils";
import { computeExtrasBreakdown } from "@/features/booking/utils/extras.utils";
import type { BookingExtra, BookingSelection, ExtraSelection, PassengerSeatSelection } from "@/features/booking/types";

/**
 * Expected fare math is written out here.
 * payment-page.tsx adds seat fees and extras on top of computePriceSummary.
 * There is no single function for that checkout total.
 */

const TAX = 0.12;
const AIRPORT = 35;

function selection(
  fareAmount: number,
  passengers: { adults: number; children: number; infants: number },
  currency = "USD"
): BookingSelection {
  return {
    fare: { price: { amount: fareAmount, currency } },
    searchContext: { passengers },
  } as BookingSelection;
}

function expectFare(
  fareAmount: number,
  counts: { adults: number; children: number; infants: number }
) {
  const passengerCount = counts.adults + counts.children + counts.infants;
  const subtotal = fareAmount * passengerCount;
  const tax = Math.round(subtotal * TAX);
  const airport = AIRPORT * passengerCount;
  const summary = computePriceSummary(selection(fareAmount, counts));

  expect(summary.farePerPerson).toBe(fareAmount);
  expect(summary.totalPassengers).toBe(passengerCount);
  expect(summary.subtotal).toBe(subtotal);
  expect(summary.taxes).toEqual([
    { label: "Taxes & fees (12%)", amount: tax },
    { label: "Airport charges", amount: airport },
  ]);
  expect(summary.totalTaxes).toBe(tax + airport);
  expect(summary.grandTotal).toBe(subtotal + tax + airport);
  return summary;
}

describe("computePriceSummary", () => {
  it("pins the published tax rate and airport charge", () => {
    expect(TAX_RATE).toBe(TAX);
    expect(AIRPORT_CHARGE_USD).toBe(AIRPORT);
  });

  it("prices one adult", () => {
    // 180 + round(21.6) + 35 = 180 + 22 + 35
    expectFare(180, { adults: 1, children: 0, infants: 0 });
    expect(computePriceSummary(selection(180, { adults: 1, children: 0, infants: 0 })).grandTotal).toBe(237);
  });

  it("multiplies the fare by every adult", () => {
    // 200 * 2 = 400; tax round(48) = 48; airport 70; total 518
    expectFare(200, { adults: 2, children: 0, infants: 0 });
    expect(computePriceSummary(selection(200, { adults: 2, children: 0, infants: 0 })).grandTotal).toBe(518);
  });

  it("counts adults, children and infants at the same fare", () => {
    // 150 * 4 = 600; tax round(72) = 72; airport 140; total 812
    const counts = { adults: 2, children: 1, infants: 1 };
    expectFare(150, counts);
    expect(computePriceSummary(selection(150, counts)).grandTotal).toBe(812);
  });

  it("rounds the 12% tax to the nearest dollar", () => {
    // 99 * 0.12 = 11.88 → 12; airport 35; total 99 + 12 + 35 = 146
    const summary = computePriceSummary(selection(99, { adults: 1, children: 0, infants: 0 }));
    expect(summary.taxes[0]?.amount).toBe(12);
    expect(summary.grandTotal).toBe(146);
  });

  it("charges the airport fee when the fare is zero", () => {
    const summary = computePriceSummary(selection(0, { adults: 1, children: 0, infants: 0 }));
    expect(summary.subtotal).toBe(0);
    expect(summary.taxes[0]?.amount).toBe(0);
    expect(summary.taxes[1]?.amount).toBe(35);
    expect(summary.grandTotal).toBe(35);
  });

  it("returns zero when no passengers are counted", () => {
    const summary = computePriceSummary(selection(180, { adults: 0, children: 0, infants: 0 }));
    expect(summary.totalPassengers).toBe(0);
    expect(summary.subtotal).toBe(0);
    expect(summary.totalTaxes).toBe(0);
    expect(summary.grandTotal).toBe(0);
  });

  it("keeps the fare currency", () => {
    const summary = computePriceSummary(selection(100, { adults: 1, children: 0, infants: 0 }, "EUR"));
    expect(summary.currency).toBe("EUR");
  });
});

describe("checkout total", () => {
  it("adds seat fees and extras to the fare total", () => {
    // Fare: 180 * 1 = 180; tax round(21.6) = 22; airport 35; fare total 237
    // Seats: 25 + 0 = 25
    // Extras: priceAtTime 40 * 2 = 80
    // Checkout: 237 + 25 + 80 = 342
    const summary = computePriceSummary(selection(180, { adults: 1, children: 0, infants: 0 }));
    const seats: PassengerSeatSelection[] = [
      seat("0", "14A", 25),
      seat("1", "14B", 0),
    ];
    const extra: BookingExtra = {
      id: "bag-extra-23",
      category: "baggage",
      name: "Extra bag",
      description: "Bag",
      price: 45,
      currency: "USD",
      selectablePerPassenger: true,
      availability: "available",
    };
    const selections: ExtraSelection[] = [
      { extraId: extra.id, passengerId: "0", quantity: 2, priceAtTime: 40, currency: "USD" },
    ];
    const seatFees = computeSeatFees(seats);
    const extrasTotal = computeExtrasBreakdown(selections, [extra]).extrasTotal;
    const checkoutTotal = summary.grandTotal + seatFees + extrasTotal;

    expect(summary.grandTotal).toBe(237);
    expect(seatFees).toBe(25);
    expect(extrasTotal).toBe(80);
    expect(checkoutTotal).toBe(342);
  });
});

function seat(passengerId: string, seatId: string, amount: number): PassengerSeatSelection {
  return {
    passengerId,
    passengerLabel: `Passenger ${passengerId}`,
    seatId,
    seatLabel: seatId,
    price: { amount, currency: "USD" },
  };
}
