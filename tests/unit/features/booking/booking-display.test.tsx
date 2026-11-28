import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ConfirmationExtras } from "@/features/booking/components/confirmation/confirmation-extras";
import { ExtrasSummary } from "@/features/trips/components/extras-summary";
import { formatPassengerName } from "@/features/booking/utils/booking.utils";
import { formatExtraAudience } from "@/features/booking/utils/extras.utils";
import type { BookingConfirmation, ExtrasSelectionData } from "@/features/booking/types";

const extras: ExtrasSelectionData = {
  savedAt: "2026-11-28T00:00:00.000Z",
  extrasTotal: 70,
  selections: [
    {
      extraId: "insurance-basic",
      passengerId: "booking",
      quantity: 1,
      priceAtTime: 25,
      currency: "USD",
    },
    {
      extraId: "bag-extra-23",
      passengerId: "0",
      quantity: 1,
      priceAtTime: 45,
      currency: "USD",
    },
  ],
};

describe("formatExtraAudience", () => {
  it("labels booking-level extras for every passenger", () => {
    expect(formatExtraAudience("booking")).toBe("All passengers");
    expect(formatExtraAudience("")).toBe("All passengers");
    expect(formatExtraAudience(undefined)).toBe("All passengers");
  });

  it("keeps decimal passenger indexes as passenger labels", () => {
    expect(formatExtraAudience("0")).toBe("Passenger 1");
    expect(formatExtraAudience("2")).toBe("Passenger 3");
  });
});

describe("formatPassengerName", () => {
  it("uses the form title label", () => {
    expect(formatPassengerName({
      title: "mr",
      firstName: "Ricardo",
      lastName: "Leon",
    })).toBe("Mr. Ricardo Leon");
  });
});

describe("extra audience labels", () => {
  it("does not render Passenger NaN on the confirmation", () => {
    render(
      <ConfirmationExtras
        confirmation={{ extras, currency: "USD" } as BookingConfirmation}
      />
    );

    expect(screen.getByText("All passengers")).toBeInTheDocument();
    expect(screen.getByText("Passenger 1")).toBeInTheDocument();
    expect(screen.queryByText(/Passenger NaN/)).not.toBeInTheDocument();
  });

  it("uses the same labels in My Trips", () => {
    render(<ExtrasSummary extras={extras} currency="USD" />);

    expect(screen.getByText("All passengers")).toBeInTheDocument();
    expect(screen.getByText("Passenger 1")).toBeInTheDocument();
    expect(screen.queryByText(/Passenger NaN/)).not.toBeInTheDocument();
  });
});
