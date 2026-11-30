import { describe, expect, it } from "vitest";
import {
  paymentFormSchema,
  type PaymentFormValues,
} from "@/features/booking/schemas/payment-form.schema";

function payment(overrides: Partial<PaymentFormValues> = {}): PaymentFormValues {
  return {
    cardHolder: "Ada Lovelace",
    cardNumber: "4242 4242 4242 4242",
    cardExpiry: "12/40",
    cardCvc: "123",
    billingCountry: "CO",
    billingAddress: "1 Demo Street",
    billingCity: "Bogota",
    billingPostal: "110111",
    acceptTerms: true,
    ...overrides,
  };
}

function paths(input: unknown): string[] {
  const result = paymentFormSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
}

describe("paymentFormSchema", () => {
  it("accepts fictional card and billing data", () => {
    expect(paymentFormSchema.safeParse(payment()).success).toBe(true);
  });

  it("accepts a 13-digit and a 19-digit card number", () => {
    expect(paymentFormSchema.safeParse(payment({ cardNumber: "4222222222222" })).success).toBe(true);
    expect(paymentFormSchema.safeParse(payment({ cardNumber: "4111111111111111111" })).success).toBe(true);
  });

  it("requires a cardholder name of 2 to 64 characters", () => {
    expect(paths(payment({ cardHolder: "" }))).toContain("cardHolder");
    expect(paths(payment({ cardHolder: "A" }))).toContain("cardHolder");
    expect(paymentFormSchema.safeParse(payment({ cardHolder: "Al" })).success).toBe(true);
    expect(paths(payment({ cardHolder: "A".repeat(65) }))).toContain("cardHolder");
  });

  it("rejects a card number outside 13 to 19 digits", () => {
    expect(paths(payment({ cardNumber: "" }))).toContain("cardNumber");
    expect(paths(payment({ cardNumber: "424242424242" }))).toContain("cardNumber");
    expect(paths(payment({ cardNumber: "42424242424242424242" }))).toContain("cardNumber");
  });

  it("rejects an expiration that is not MM/YY", () => {
    expect(paths(payment({ cardExpiry: "13/40" }))).toContain("cardExpiry");
    expect(paths(payment({ cardExpiry: "00/40" }))).toContain("cardExpiry");
    expect(paths(payment({ cardExpiry: "1240" }))).toContain("cardExpiry");
  });

  it("rejects a card that is already past its expiry month", () => {
    expect(paths(payment({ cardExpiry: "01/20" }))).toContain("cardExpiry");
  });

  it("rejects a security code that is not 3 or 4 digits", () => {
    expect(paths(payment({ cardCvc: "12" }))).toContain("cardCvc");
    expect(paths(payment({ cardCvc: "12345" }))).toContain("cardCvc");
    expect(paths(payment({ cardCvc: "12a" }))).toContain("cardCvc");
    expect(paymentFormSchema.safeParse(payment({ cardCvc: "1234" })).success).toBe(true);
  });

  it("requires billing country, address, city and postal code", () => {
    expect(paths(payment({ billingCountry: "" }))).toContain("billingCountry");
    expect(paths(payment({ billingAddress: "ab" }))).toContain("billingAddress");
    expect(paths(payment({ billingCity: "" }))).toContain("billingCity");
    expect(paths(payment({ billingPostal: "" }))).toContain("billingPostal");
  });

  it("requires the terms to be accepted", () => {
    expect(paths(payment({ acceptTerms: false }))).toContain("acceptTerms");
  });
});
