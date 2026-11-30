import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FlightCard } from "@/features/flights/components/flight-results/flight-card";
import { FlightFilters } from "@/features/flights/components/flight-results/flight-filters";
import { FlightResultsEmpty } from "@/features/flights/components/flight-results/flight-results-empty";
import { FlightSort } from "@/features/flights/components/flight-results/flight-sort";
import type { Fare, FlightActiveFilters, FlightResult } from "@/features/flights/types";

const filters: FlightActiveFilters = { stops: [], maxPrice: null, departurePeriods: [] };

function fare(id: string, name: string, amount: number, cabin: Fare["brand"]["cabinClass"]): Fare {
  return {
    id,
    brand: {
      id,
      name,
      cabinClass: cabin,
      isRefundable: false,
      isChangeable: false,
      changeFeeUsd: null,
      baggage: { carryOn: null, checked: null },
      highlights: ["1 carry-on"],
    },
    price: { amount, currency: "USD" },
    seatsAvailable: 6,
    isAvailable: true,
  };
}

function sample(stopCount: number): FlightResult {
  const legs = [
    {
      id: "leg-1",
      flightNumber: "AE 101",
      aircraft: { code: "789", name: "Boeing 787-9" },
      origin: { code: "BOG", name: "Bogota", city: "Bogota", country: "CO" },
      destination: { code: stopCount > 0 ? "MEX" : "MIA", name: "Airport", city: "City", country: "CO" },
      departureAt: "2026-12-16T06:00:00",
      arrivalAt: "2026-12-16T09:20:00",
      durationMinutes: 200,
      isCodeshare: false,
    },
  ];
  if (stopCount > 0) {
    legs.push({
      ...legs[0]!,
      id: "leg-2",
      flightNumber: "AE 401",
      destination: { code: "MIA", name: "Miami", city: "Miami", country: "US" },
      departureAt: "2026-12-16T10:30:00",
      arrivalAt: "2026-12-16T13:15:00",
    });
  }
  return {
    id: stopCount > 0 ? "AE201" : "AE101",
    legs,
    totalDurationMinutes: stopCount > 0 ? 375 : 200,
    stopCount,
    tags: stopCount > 0 ? [] : ["fastest"],
    fares: [fare("saver", "Economy Saver", 199, "economy"), fare("biz", "Business Comfort", 899, "business")],
  };
}

describe("flight results", () => {
  it("renders a direct flight and its economy fares", () => {
    render(<FlightCard flight={sample(0)} cabinClass="economy" />);

    expect(screen.getByRole("article", { name: /flight ae 101/i })).toBeInTheDocument();
    expect(screen.getByText("Direct")).toBeInTheDocument();
    expect(screen.getByText("06:00")).toBeInTheDocument();
    expect(screen.getByText("Economy Saver")).toBeInTheDocument();
    expect(screen.queryByText("Business Comfort")).not.toBeInTheDocument();
  });

  it("renders the connection and selects the clicked fare", async () => {
    const user = userEvent.setup();
    const onSelectFare = vi.fn();
    render(<FlightCard flight={sample(1)} cabinClass="economy" onSelectFare={onSelectFare} />);

    expect(screen.getByText("1 stop")).toBeInTheDocument();
    expect(screen.getByText("via MEX")).toBeInTheDocument();
    expect(screen.getByText("13:15")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Select Economy Saver for $199" }));
    expect(onSelectFare).toHaveBeenCalledOnce();
    expect(onSelectFare.mock.calls[0]?.[1].id).toBe("saver");
  });

  it("shows the empty results state", () => {
    render(<FlightResultsEmpty />);
    expect(screen.getByRole("status")).toHaveTextContent("No flights found");
    expect(screen.getByRole("link", { name: "New search" })).toHaveAttribute("href", "/");
  });

  it("toggles a stop filter and a sort option", async () => {
    const user = userEvent.setup();
    const onFilter = vi.fn();
    const onSort = vi.fn();

    render(
      <>
        <FlightFilters flights={[sample(0)]} filters={filters} onChange={onFilter} />
        <FlightSort value="price_asc" count={2} onChange={onSort} />
      </>
    );

    await user.click(screen.getByRole("checkbox", { name: "Direct" }));
    expect(onFilter).toHaveBeenCalledWith({ ...filters, stops: [0] });

    await user.click(screen.getByRole("button", { name: "Fastest first" }));
    expect(onSort).toHaveBeenCalledWith("duration_asc");
    expect(screen.getByText("2 flights found")).toBeInTheDocument();
  });
});
