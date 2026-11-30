import { describe, expect, it } from "vitest";
import { ALL_EXTRAS, INSURANCE_EXTRA_IDS, MEAL_EXTRA_IDS } from "@/features/booking/mocks/extras.mock";
import {
  computeExtrasBreakdown,
  getSelectionQty,
  selectMealForPassenger,
  setExtraQty,
  toggleBookingExtra,
} from "@/features/booking/utils/extras.utils";
import type { BookingExtra, ExtraSelection } from "@/features/booking/types";

function extra(partial: Pick<BookingExtra, "id" | "category" | "price"> & Partial<BookingExtra>): BookingExtra {
  return {
    name: partial.id,
    description: partial.id,
    currency: "USD",
    selectablePerPassenger: partial.category !== "insurance",
    availability: "available",
    ...partial,
  };
}

const bag = extra({ id: "bag-extra-23", category: "baggage", price: 45 });
const standardMeal = extra({ id: "meal-standard", category: "meal", price: 0 });
const veganMeal = extra({ id: "meal-vegan", category: "meal", price: 5 });
const basicInsurance = extra({ id: "insurance-basic", category: "insurance", price: 25 });
const premiumInsurance = extra({ id: "insurance-premium", category: "insurance", price: 55 });

describe("setExtraQty", () => {
  it("adds one extra", () => {
    const next = setExtraQty([], bag, "0", 1);
    expect(next).toEqual([
      { extraId: "bag-extra-23", passengerId: "0", quantity: 1, priceAtTime: 45, currency: "USD" },
    ]);
    expect(getSelectionQty(next, bag.id, "0")).toBe(1);
  });

  it("stores a quantity greater than one", () => {
    const next = setExtraQty([], bag, "0", 2);
    expect(next[0]?.quantity).toBe(2);
    expect(next[0]?.priceAtTime).toBe(45);
  });

  it("keeps extras for different passengers", () => {
    const first = setExtraQty([], bag, "0", 1);
    const both = setExtraQty(first, bag, "1", 2);
    expect(getSelectionQty(both, bag.id, "0")).toBe(1);
    expect(getSelectionQty(both, bag.id, "1")).toBe(2);
  });

  it("removes the extra when the quantity is zero", () => {
    const selected = setExtraQty([], bag, "0", 2);
    expect(setExtraQty(selected, bag, "0", 0)).toEqual([]);
  });

  it("removes the extra when the quantity is negative", () => {
    const selected = setExtraQty([], bag, "0", 1);
    expect(setExtraQty(selected, bag, "0", -1)).toEqual([]);
  });
});

describe("meal exclusivity", () => {
  const mealIds = new Set([standardMeal.id, veganMeal.id]);

  it("replaces the meal already chosen for that passenger", () => {
    const first = selectMealForPassenger([], standardMeal, "0", mealIds);
    const replaced = selectMealForPassenger(first, veganMeal, "0", mealIds);

    expect(replaced).toEqual([
      { extraId: veganMeal.id, passengerId: "0", quantity: 1, priceAtTime: 5, currency: "USD" },
    ]);
  });

  it("clears the meal when the same option is chosen again", () => {
    const selected = selectMealForPassenger([], standardMeal, "0", mealIds);
    expect(selectMealForPassenger(selected, standardMeal, "0", mealIds)).toEqual([]);
  });

  it("leaves another passenger's meal in place", () => {
    const first = selectMealForPassenger([], standardMeal, "0", mealIds);
    const both = selectMealForPassenger(first, veganMeal, "1", mealIds);
    const replaced = selectMealForPassenger(both, veganMeal, "0", mealIds);

    expect(getSelectionQty(replaced, veganMeal.id, "1")).toBe(1);
    expect(getSelectionQty(replaced, veganMeal.id, "0")).toBe(1);
    expect(getSelectionQty(replaced, standardMeal.id, "0")).toBe(0);
  });

  it("uses the catalogue meal ids", () => {
    const standard = ALL_EXTRAS.find((item) => item.id === "meal-standard");
    const vegan = ALL_EXTRAS.find((item) => item.id === "meal-vegan");
    expect(standard).toBeDefined();
    expect(vegan).toBeDefined();

    const selected = selectMealForPassenger([], standard!, "0", MEAL_EXTRA_IDS);
    const replaced = selectMealForPassenger(selected, vegan!, "0", MEAL_EXTRA_IDS);
    expect(replaced.map((item) => item.extraId)).toEqual(["meal-vegan"]);
  });
});

describe("booking-level insurance", () => {
  const insuranceIds = new Set([basicInsurance.id, premiumInsurance.id]);

  it("selects insurance for the whole booking", () => {
    const selected = toggleBookingExtra([], basicInsurance, insuranceIds);
    expect(selected).toEqual([
      {
        extraId: basicInsurance.id,
        passengerId: "booking",
        quantity: 1,
        priceAtTime: 25,
        currency: "USD",
      },
    ]);
  });

  it("keeps only one insurance option", () => {
    const basic = toggleBookingExtra([], basicInsurance, insuranceIds);
    const premium = toggleBookingExtra(basic, premiumInsurance, insuranceIds);
    expect(premium.map((item) => item.extraId)).toEqual([premiumInsurance.id]);
  });

  it("removes insurance when the active option is toggled off", () => {
    const selected = toggleBookingExtra([], basicInsurance, insuranceIds);
    expect(toggleBookingExtra(selected, basicInsurance, insuranceIds)).toEqual([]);
  });

  it("uses the catalogue insurance ids", () => {
    const basic = ALL_EXTRAS.find((item) => item.id === "insurance-basic");
    const premium = ALL_EXTRAS.find((item) => item.id === "insurance-premium");
    expect(basic).toBeDefined();
    expect(premium).toBeDefined();

    const selected = toggleBookingExtra([], basic!, INSURANCE_EXTRA_IDS);
    const replaced = toggleBookingExtra(selected, premium!, INSURANCE_EXTRA_IDS);
    expect(replaced.map((item) => item.extraId)).toEqual(["insurance-premium"]);
    expect(replaced[0]?.passengerId).toBe("booking");
  });
});

describe("computeExtrasBreakdown", () => {
  it("ignores an unknown extra id", () => {
    const selections: ExtraSelection[] = [
      { extraId: "not-a-real-extra", passengerId: "0", quantity: 2, priceAtTime: 80, currency: "USD" },
    ];
    expect(computeExtrasBreakdown(selections, ALL_EXTRAS)).toEqual({
      baggageFees: 0,
      mealFees: 0,
      priorityFees: 0,
      loungeFees: 0,
      insuranceFees: 0,
      extrasTotal: 0,
    });
  });

  it("splits fees by category using priceAtTime", () => {
    const catalogue = [
      extra({ id: "bag", category: "baggage", price: 45 }),
      extra({ id: "meal", category: "meal", price: 5 }),
      extra({ id: "priority", category: "priority-boarding", price: 12 }),
      extra({ id: "lounge", category: "lounge", price: 35 }),
      extra({ id: "cover", category: "insurance", price: 25 }),
    ];
    const selections: ExtraSelection[] = [
      { extraId: "bag", passengerId: "0", quantity: 2, priceAtTime: 10, currency: "USD" },
      { extraId: "meal", passengerId: "1", quantity: 1, priceAtTime: 5, currency: "USD" },
      { extraId: "priority", passengerId: "0", quantity: 1, priceAtTime: 12, currency: "USD" },
      { extraId: "lounge", passengerId: "0", quantity: 1, priceAtTime: 35, currency: "USD" },
      { extraId: "cover", passengerId: "booking", quantity: 1, priceAtTime: 25, currency: "USD" },
    ];

    // 20 + 5 + 12 + 35 + 25 = 97. Catalogue price of the bag (45) is not used.
    expect(computeExtrasBreakdown(selections, catalogue)).toEqual({
      baggageFees: 20,
      mealFees: 5,
      priorityFees: 12,
      loungeFees: 35,
      insuranceFees: 25,
      extrasTotal: 97,
    });
  });
});
