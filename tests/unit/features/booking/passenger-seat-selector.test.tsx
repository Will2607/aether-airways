import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PassengerSeatSelector } from "@/features/booking/components/passenger-seat-selector";
import type { PassengerListItem, PassengerSeatSelection } from "@/features/booking/types";

const passengers: PassengerListItem[] = [
  { id: "0", label: "Adult 1", name: "Ada Lovelace" },
  { id: "1", label: "Adult 2", name: "Grace Hopper" },
];

const selections: PassengerSeatSelection[] = [
  {
    passengerId: "0",
    passengerLabel: "Adult 1 — Ada Lovelace",
    seatId: "14A",
    seatLabel: "14A",
    price: { amount: 25, currency: "USD" },
  },
];

function renderSelector(
  onSelectPassenger = vi.fn(),
  onClearSeat = vi.fn()
) {
  render(
    <PassengerSeatSelector
      passengers={passengers}
      selections={selections}
      activeIdx={0}
      onSelectPassenger={onSelectPassenger}
      onClearSeat={onClearSeat}
    />
  );
  return { onSelectPassenger, onClearSeat };
}

describe("PassengerSeatSelector", () => {
  it("keeps the passenger and clear-seat buttons as siblings", () => {
    renderSelector();

    const activate = screen.getByRole("button", { name: /Adult 1 — Ada Lovelace, seated at 14A/ });
    const clear = screen.getByRole("button", { name: "Remove seat 14A for Adult 1" });

    expect(activate.contains(clear)).toBe(false);
    expect(clear.contains(activate)).toBe(false);
    expect(activate.parentElement).toBe(clear.parentElement);
    expect(activate.parentElement?.tagName).toBe("LI");
    expect(document.querySelector("button button")).toBeNull();
  });

  it("activates a passenger without clearing a seat", async () => {
    const user = userEvent.setup();
    const { onSelectPassenger, onClearSeat } = renderSelector();

    await user.click(screen.getByRole("button", { name: /Adult 2 — Grace Hopper, no seat selected/ }));

    expect(onSelectPassenger).toHaveBeenCalledTimes(1);
    expect(onSelectPassenger).toHaveBeenCalledWith(1);
    expect(onClearSeat).not.toHaveBeenCalled();
  });

  it("clears a seat without activating a passenger", async () => {
    const user = userEvent.setup();
    const { onSelectPassenger, onClearSeat } = renderSelector();

    await user.click(screen.getByRole("button", { name: "Remove seat 14A for Adult 1" }));

    expect(onClearSeat).toHaveBeenCalledTimes(1);
    expect(onClearSeat).toHaveBeenCalledWith("0");
    expect(onSelectPassenger).not.toHaveBeenCalled();
  });
});
