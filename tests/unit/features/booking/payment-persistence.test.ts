import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CONFIRMATION_STORAGE_KEY } from "@/features/booking/constants";
import { confirmationService } from "@/features/booking/services/confirmation.service";
import { processMockPayment } from "@/features/booking/services/payment.service";
import { buildBookingConfirmation } from "@/features/booking/utils/booking-confirmation.utils";
import { BOOKINGS_STORAGE_KEY } from "@/features/trips/constants";
import { bookingsService } from "@/features/trips/services/bookings.service";
import type {
  BookingPriceSummary,
  BookingSelection,
  ExtrasBreakdown,
  PassengerFormData,
  SeatSelectionData,
} from "@/features/booking/types";

const PAN = "4242424242424242";
const CVC = "123";
const NOW = new Date("2026-11-30T20:00:00.000Z");

const selection = {
  fare: { price: { amount: 180, currency: "USD" } },
  searchContext: { passengers: { adults: 1, children: 0, infants: 0 } },
} as BookingSelection;

const passengers = {
  contact: { email: "ada@example.com", countryCode: "+1", phone: "2025550143" },
  passengers: [],
  savedAt: "2026-11-30T20:00:00.000Z",
} as PassengerFormData;

const seats = {
  savedAt: "2026-11-30T20:00:00.000Z",
  selections: [],
  totalSeatFee: 25,
} as SeatSelectionData;

const priceSummary = {
  farePerPerson: 180,
  currency: "USD",
  passengers: { adults: 1, children: 0, infants: 0 },
  totalPassengers: 1,
  subtotal: 180,
  taxes: [],
  totalTaxes: 57,
  grandTotal: 237,
} as BookingPriceSummary;

const extrasBreakdown: ExtrasBreakdown = {
  baggageFees: 45,
  mealFees: 0,
  priorityFees: 0,
  loungeFees: 0,
  insuranceFees: 0,
  extrasTotal: 45,
};

function stringsIn(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringsIn);
  if (value && typeof value === "object") return Object.values(value).flatMap(stringsIn);
  return [];
}

describe("payment persistence", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
    localStorage.clear();
  });

  it("stores the checkout total and only the safe payment fields", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);

    const confirmation = buildBookingConfirmation({
      selection,
      passengers,
      seats,
      extras: null,
      priceSummary,
      seatFees: 25,
      extrasBreakdown,
      grandTotal: 307,
      currency: "USD",
      payment: {
        method: "card",
        brand: "visa",
        last4: "4242",
        holder: "Ada Lovelace",
        transactionId: "TXN-1",
      },
    });

    confirmationService.save(confirmation);
    bookingsService.save(confirmation);

    const sessionRaw = sessionStorage.getItem(CONFIRMATION_STORAGE_KEY);
    const localRaw = localStorage.getItem(BOOKINGS_STORAGE_KEY);
    expect(sessionRaw).not.toBeNull();
    expect(localRaw).not.toBeNull();

    const storedSession = JSON.parse(sessionRaw!) as {
      grandTotal: number;
      payment: Record<string, string>;
    };
    const storedTrips = JSON.parse(localRaw!) as Array<{ payment: Record<string, string> }>;

    expect(storedSession.grandTotal).toBe(307);
    expect(storedSession.payment).toEqual({
      method: "card",
      brand: "visa",
      last4: "4242",
      holder: "Ada Lovelace",
      transactionId: "TXN-1",
    });
    expect(Object.keys(storedSession.payment).sort()).toEqual([
      "brand",
      "holder",
      "last4",
      "method",
      "transactionId",
    ]);
    expect(storedTrips[0]?.payment).toEqual(storedSession.payment);

    const serialized = `${sessionRaw}${localRaw}`;
    expect(serialized).not.toContain(PAN);
    expect(serialized).not.toContain(CVC);
    expect(stringsIn(storedSession)).not.toContain(PAN);
    expect(stringsIn(storedSession)).not.toContain(CVC);

    expect(confirmation.bookingRef).toMatch(/^AE[A-HJ-NP-Z2-9]{4}$/);
    expect(confirmation.confirmedAt).toBe(NOW.toISOString());
    expect(confirmationService.get()?.grandTotal).toBe(307);
  });

  it("does not write a booking when the mock payment is declined", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);

    const pending = processMockPayment({
      normalizedCardNumber: "4111111111110000",
      holderName: "Ada Lovelace",
    });
    await vi.advanceTimersByTimeAsync(1500);
    const result = await pending;

    expect(result.success).toBe(false);
    expect(sessionStorage.getItem(CONFIRMATION_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(BOOKINGS_STORAGE_KEY)).toBeNull();
    expect(confirmationService.get()).toBeNull();
    expect(bookingsService.getByRef("AE46SE")).toBeNull();
  });
});
