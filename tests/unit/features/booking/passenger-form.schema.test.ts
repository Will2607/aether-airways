import { describe, expect, it } from "vitest";
import {
  passengerFormSchema,
  type PassengerFormPayload,
} from "@/features/booking/schemas/passenger-form.schema";

/** Same clock the schema uses: UTC calendar day, not the local one. */
function schemaToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function shiftUtcDay(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function passenger(
  overrides: Partial<PassengerFormPayload["passengers"][number]> = {}
): PassengerFormPayload["passengers"][number] {
  return {
    passengerType: "adult",
    title: "mr",
    firstName: "Ricardo",
    middleName: "",
    lastName: "Leon",
    dateOfBirth: "1990-05-15",
    gender: "male",
    nationality: "CO",
    documentType: "passport",
    documentNumber: "PA123456",
    documentExpiry: "2030-01-01",
    ...overrides,
  };
}

function payload(
  passengers: PassengerFormPayload["passengers"] = [passenger()],
  contact: Partial<PassengerFormPayload["contact"]> = {}
): PassengerFormPayload {
  return {
    contact: {
      email: "ricardo@example.com",
      countryCode: "+57",
      phone: "3001234567",
      ...contact,
    },
    passengers,
  };
}

function issuesFor(input: unknown) {
  const result = passengerFormSchema.safeParse(input);
  return result.success ? [] : result.error.issues;
}

function paths(input: unknown): string[] {
  return issuesFor(input).map((issue) => issue.path.join("."));
}

describe("passengerFormSchema", () => {
  it("accepts a complete passenger", () => {
    expect(passengerFormSchema.safeParse(payload()).success).toBe(true);
  });

  it("accepts several passengers", () => {
    const result = passengerFormSchema.safeParse(payload([
      passenger(),
      passenger({
        passengerType: "child",
        firstName: "Ana",
        lastName: "Leon",
        dateOfBirth: "2016-04-02",
      }),
    ]));
    expect(result.success).toBe(true);
  });

  it("rejects a form with no passengers", () => {
    expect(passengerFormSchema.safeParse(payload([])).success).toBe(false);
  });

  it("rejects an empty required field", () => {
    expect(paths(payload([passenger({ firstName: "" })]))).toContain("passengers.0.firstName");
    expect(paths(payload([passenger({ lastName: "" })]))).toContain("passengers.0.lastName");
    expect(paths(payload([], { email: "" }))).toContain("contact.email");
  });

  it("rejects an invalid email", () => {
    expect(paths(payload([passenger()], { email: "not-an-email" }))).toContain("contact.email");
  });

  it("rejects a phone number that is not 7 to 15 digits", () => {
    expect(paths(payload([passenger()], { phone: "300-123" }))).toContain("contact.phone");
    expect(paths(payload([passenger()], { phone: "123456" }))).toContain("contact.phone");
    expect(paths(payload([passenger()], { phone: "1234567890123456" }))).toContain("contact.phone");
    expect(passengerFormSchema.safeParse(payload([passenger()], { phone: "1234567" })).success).toBe(true);
  });

  it("rejects a date of birth that is missing, malformed, or not in the past", () => {
    expect(paths(payload([passenger({ dateOfBirth: "" })]))).toContain("passengers.0.dateOfBirth");
    expect(paths(payload([passenger({ dateOfBirth: "15-05-1990" })]))).toContain("passengers.0.dateOfBirth");
    expect(paths(payload([passenger({ dateOfBirth: schemaToday() })]))).toContain("passengers.0.dateOfBirth");
    expect(paths(payload([passenger({ dateOfBirth: "2099-01-01" })]))).toContain("passengers.0.dateOfBirth");
  });

  it("rejects a document number outside 5 to 20 characters", () => {
    expect(paths(payload([passenger({ documentNumber: "AB12" })]))).toContain("passengers.0.documentNumber");
    expect(paths(payload([passenger({ documentNumber: "A".repeat(21) })]))).toContain("passengers.0.documentNumber");
    expect(passengerFormSchema.safeParse(payload([passenger({ documentNumber: "ABCDE" })])).success).toBe(true);
  });

  it("rejects a document that expires today or earlier", () => {
    const today = schemaToday();
    expect(paths(payload([passenger({ documentExpiry: today })]))).toContain("passengers.0.documentExpiry");
    expect(paths(payload([passenger({ documentExpiry: shiftUtcDay(today, -1) })]))).toContain("passengers.0.documentExpiry");
    expect(passengerFormSchema.safeParse(payload([
      passenger({ documentExpiry: shiftUtcDay(today, 1) }),
    ])).success).toBe(true);
  });

  it("requires a two-letter uppercase nationality", () => {
    expect(paths(payload([passenger({ nationality: "" })]))).toContain("passengers.0.nationality");
    expect(paths(payload([passenger({ nationality: "co" })]))).toContain("passengers.0.nationality");
    expect(paths(payload([passenger({ nationality: "COL" })]))).toContain("passengers.0.nationality");
    expect(passengerFormSchema.safeParse(payload([passenger({ nationality: "CO" })])).success).toBe(true);
  });

  it("fails the whole form when one passenger in the list is invalid", () => {
    const result = passengerFormSchema.safeParse(payload([
      passenger(),
      passenger({ documentNumber: "1" }),
    ]));
    expect(result.success).toBe(false);
  });

  it("does not check age against adult, child, or infant", () => {
    const infantBornIn1990 = passengerFormSchema.safeParse(payload([
      passenger({ passengerType: "infant", dateOfBirth: "1990-05-15" }),
    ]));
    const adultBornYesterday = passengerFormSchema.safeParse(payload([
      passenger({ passengerType: "adult", dateOfBirth: shiftUtcDay(schemaToday(), -1) }),
    ]));
    expect(infantBornIn1990.success).toBe(true);
    expect(adultBornYesterday.success).toBe(true);
  });
});
