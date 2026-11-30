import { afterEach, describe, expect, it, vi } from "vitest";
import { processMockPayment } from "@/features/booking/services/payment.service";

const NOW = new Date("2026-11-30T20:00:00.000Z");

async function pay(cardNumber: string) {
  const pending = processMockPayment({
    normalizedCardNumber: cardNumber,
    holderName: "Ada Lovelace",
  });
  await vi.advanceTimersByTimeAsync(1500);
  return pending;
}

describe("processMockPayment", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("approves a card and returns only the safe fields", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const cardNumber = "4242424242424242";

    const result = await pay(cardNumber);

    expect(result).toEqual({
      success: true,
      transactionId: `TXN-${NOW.getTime() + 1500}`,
      last4: "4242",
      brand: "visa",
    });
    expect(JSON.stringify(result)).not.toContain(cardNumber);
    expect(result).not.toHaveProperty("cardCvc");
    expect(result).not.toHaveProperty("cvc");
    expect(result).not.toHaveProperty("cvv");
  });

  it.each([
    ["5555555555554444", "mastercard", "4444"],
    ["378282246310005", "amex", "0005"],
    ["6011111111111117", "discover", "1117"],
  ])("approves %s as %s ending %s", async (cardNumber, brand, last4) => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);

    const result = await pay(cardNumber);

    expect(result).toMatchObject({ success: true, brand, last4 });
    expect(JSON.stringify(result)).not.toContain(cardNumber);
  });

  it("declines a card whose last four digits are 0000", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const cardNumber = "4111111111110000";

    const result = await pay(cardNumber);

    expect(result).toEqual({
      success: false,
      errorCode: "card_declined",
      message: "Your card was declined. Please check your details or use a different card.",
    });
    expect(result).not.toHaveProperty("transactionId");
    expect(result).not.toHaveProperty("last4");
    expect(JSON.stringify(result)).not.toContain(cardNumber);
    expect(JSON.stringify(result)).not.toContain("cvc");
  });

  it("approves a card that contains 0000 before the last four digits", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);

    const result = await pay("4000000000004242");

    expect(result).toMatchObject({ success: true, last4: "4242", brand: "visa" });
  });
});
