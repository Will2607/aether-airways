import { describe, expect, it } from "vitest";
import {
  brandLabel,
  detectCardBrand,
  formatCardNumber,
  formatExpiry,
  maskCardNumber,
} from "@/features/booking/utils/card.utils";

describe("formatCardNumber", () => {
  it("groups digits in fours", () => {
    expect(formatCardNumber("4242424242424242")).toBe("4242 4242 4242 4242");
  });

  it("strips letters and existing separators", () => {
    expect(formatCardNumber("4242-4242")).toBe("4242 4242");
    expect(formatCardNumber("abcd")).toBe("");
  });

  it("leaves a short entry ungrouped", () => {
    expect(formatCardNumber("411")).toBe("411");
    expect(formatCardNumber("")).toBe("");
  });

  it("stops the formatted value at 19 characters", () => {
    expect(formatCardNumber("4242424242424242123")).toBe("4242 4242 4242 4242");
    expect(formatCardNumber("4242424242424242123")).toHaveLength(19);
  });
});

describe("formatExpiry", () => {
  it("inserts the slash after the month", () => {
    expect(formatExpiry("1228")).toBe("12/28");
    expect(formatExpiry("12")).toBe("12");
    expect(formatExpiry("1")).toBe("1");
  });

  it("keeps only the first four digits", () => {
    expect(formatExpiry("12/2899")).toBe("12/28");
    expect(formatExpiry("ab")).toBe("");
  });
});

describe("detectCardBrand", () => {
  it.each([
    ["4242424242424242", "visa"],
    ["4", "visa"],
    ["5555555555554444", "mastercard"],
    ["510000", "mastercard"],
    ["378282246310005", "amex"],
    ["371449635398431", "amex"],
    ["6011111111111117", "discover"],
    ["6511111111111111", "discover"],
  ])("reads %s as %s", (number, brand) => {
    expect(detectCardBrand(number)).toBe(brand);
  });

  it.each([
    "",
    "50",
    "56",
    "36",
    "6012",
    "2221000000000000",
  ])("returns unknown for %s", (number) => {
    expect(detectCardBrand(number)).toBe("unknown");
  });
});

describe("maskCardNumber", () => {
  it("shows only the supplied last four digits", () => {
    expect(maskCardNumber("4242")).toBe("•••• •••• •••• 4242");
  });

  it("does not pad or reject a short last-four value", () => {
    expect(maskCardNumber("42")).toBe("•••• •••• •••• 42");
  });
});

describe("brandLabel", () => {
  it.each([
    ["visa", "Visa"],
    ["mastercard", "Mastercard"],
    ["amex", "Amex"],
    ["discover", "Discover"],
    ["unknown", "Card"],
  ])("labels %s as %s", (brand, label) => {
    expect(brandLabel(brand)).toBe(label);
  });
});
