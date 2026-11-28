import type {
  BookingPriceSummary,
  BookingSelection,
  PassengerDetails,
  PassengerListItem,
} from "@/features/booking/types";
import { TAX_RATE, AIRPORT_CHARGE_USD } from "@/features/booking/constants";
import { TITLE_OPTIONS } from "@/features/booking/constants/form-options";

const TITLE_LABELS = new Map(TITLE_OPTIONS.map((option) => [option.value, option.label]));

/** Display name with the title label from the passenger form, e.g. "Mr. Ricardo Leon". */
export function formatPassengerName(
  passenger: Pick<PassengerDetails, "title" | "firstName" | "middleName" | "lastName">
): string {
  const title = TITLE_LABELS.get(passenger.title) ?? passenger.title;
  return [title, passenger.firstName, passenger.middleName, passenger.lastName]
    .filter(Boolean)
    .join(" ");
}

/**
 * Build a display-friendly passenger list from raw PassengerDetails.
 * Shared between Seat Selection and Extras pages.
 */
export function buildPassengerList(passengers: PassengerDetails[]): PassengerListItem[] {
  const counts: Record<string, number> = {};
  return passengers.map((p, idx) => {
    const type                = p.passengerType;
    counts[type]              = (counts[type] ?? 0) + 1;
    const typeLabel           = type.charAt(0).toUpperCase() + type.slice(1);
    return {
      id:    String(idx),
      label: `${typeLabel} ${counts[type]}`,
      name:  formatPassengerName(p) || "—",
    };
  });
}

/** Format a number as currency (USD by default) */
export function formatCurrency(amount: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
}

/**
 * Compute the full price summary for a booking selection.
 * Uses mock tax rates — replace with real pricing API in production.
 */
export function computePriceSummary(selection: BookingSelection): BookingPriceSummary {
  const { fare, searchContext: { passengers } } = selection;
  const { amount, currency } = fare.price;

  const totalPassengers = passengers.adults + passengers.children + passengers.infants;
  const subtotal = amount * totalPassengers;

  const taxAmount    = Math.round(subtotal * TAX_RATE);
  const airportCharge = AIRPORT_CHARGE_USD * totalPassengers;

  const taxes = [
    { label: "Taxes & fees (12%)", amount: taxAmount         },
    { label: "Airport charges",    amount: airportCharge     },
  ];
  const totalTaxes = taxes.reduce((sum, t) => sum + t.amount, 0);

  return {
    farePerPerson: amount,
    currency,
    passengers,
    totalPassengers,
    subtotal,
    taxes,
    totalTaxes,
    grandTotal: subtotal + totalTaxes,
  };
}
