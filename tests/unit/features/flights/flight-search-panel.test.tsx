import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FlightSearchPanel } from "@/features/flights/components/flight-search-panel/flight-search-panel";

const push = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

/** Same conversion the panel uses: local calendar date, then UTC day. */
function panelDate(year: number, monthIndex: number, day: number): string {
  return new Date(year, monthIndex, day).toISOString().slice(0, 10);
}

function searchButton() {
  return screen.getByRole("button", { name: /search flights/i });
}

async function chooseAirport(user: ReturnType<typeof userEvent.setup>, label: "From" | "To", query: string, optionName: RegExp) {
  const field = screen.getByRole("combobox", { name: label });
  await user.click(field);
  await user.type(field, query);
  await user.click(screen.getByRole("option", { name: optionName }));
}

async function chooseDate(
  user: ReturnType<typeof userEvent.setup>,
  label: "Departure" | "Return",
  monthLabel: string,
  dayLabel: string
) {
  await user.click(screen.getByRole("button", { name: new RegExp(`^${label}:`) }));
  const dialog = screen.getByRole("dialog", { name: new RegExp(`${label} date picker`, "i") });

  for (let step = 0; step < 24 && !within(dialog).queryByText(monthLabel); step += 1) {
    await user.click(within(dialog).getByRole("button", { name: "Go to next month" }));
  }

  await user.click(within(dialog).getByRole("button", { name: dayLabel }));
}

function submittedUrl(): URLSearchParams {
  const href = push.mock.calls.at(-1)?.[0] as string;
  return new URL(href, "http://localhost").searchParams;
}

describe("FlightSearchPanel", () => {
  beforeEach(() => {
    push.mockReset();
  });

  it("asks for an origin and focuses that field", async () => {
    const user = userEvent.setup();
    render(<FlightSearchPanel />);

    await user.click(searchButton());

    expect(screen.getByText("Please select an origin city.")).toBeInTheDocument();
    expect(document.activeElement).toHaveAttribute("id", "origin");
    expect(push).not.toHaveBeenCalled();
  });

  it("asks for a destination after an origin is chosen", async () => {
    const user = userEvent.setup();
    render(<FlightSearchPanel />);

    await chooseAirport(user, "From", "BOG", /Bogot/);
    await user.click(searchButton());

    expect(screen.getByText("Please select a destination city.")).toBeInTheDocument();
    expect(document.activeElement).toHaveAttribute("id", "destination");
    expect(push).not.toHaveBeenCalled();
  });

  it("rejects the same airport at both ends", async () => {
    const user = userEvent.setup();
    render(<FlightSearchPanel />);

    await chooseAirport(user, "From", "BOG", /Bogot/);
    await chooseAirport(user, "To", "BOG", /Bogot/);
    await user.click(searchButton());

    expect(screen.getByText("Origin and destination must be different.")).toBeInTheDocument();
    expect(document.activeElement).toHaveAttribute("id", "destination");
    expect(push).not.toHaveBeenCalled();
  });

  it("asks for a departure date and focuses it before the return date", async () => {
    const user = userEvent.setup();
    render(<FlightSearchPanel />);

    await chooseAirport(user, "From", "BOG", /Bogot/);
    await chooseAirport(user, "To", "MIA", /Miami/);
    await user.click(searchButton());

    expect(screen.getByText("Please select a departure date.")).toBeInTheDocument();
    expect(document.activeElement).toHaveAttribute("id", "departure-date");
    expect(push).not.toHaveBeenCalled();
  });

  it("asks for a return date on a round trip", async () => {
    const user = userEvent.setup();
    render(<FlightSearchPanel />);

    await chooseAirport(user, "From", "BOG", /Bogot/);
    await chooseAirport(user, "To", "MIA", /Miami/);
    await chooseDate(user, "Departure", "January 2027", "January 15, 2027");
    await user.click(searchButton());

    expect(screen.getByText("Please select a return date.")).toBeInTheDocument();
    expect(document.activeElement).toHaveAttribute("id", "return-date");
    expect(push).not.toHaveBeenCalled();
  });

  it("rejects a return date earlier than departure", async () => {
    const user = userEvent.setup();
    render(<FlightSearchPanel />);

    await chooseAirport(user, "From", "BOG", /Bogot/);
    await chooseAirport(user, "To", "MIA", /Miami/);
    await chooseDate(user, "Return", "January 2027", "January 10, 2027");
    await chooseDate(user, "Departure", "January 2027", "January 20, 2027");
    await user.click(searchButton());

    expect(screen.getByText("Return date cannot be before departure.")).toBeInTheDocument();
    expect(document.activeElement).toHaveAttribute("id", "return-date");
    expect(push).not.toHaveBeenCalled();
  });

  it("navigates a one-way search without a return date", async () => {
    const user = userEvent.setup();
    render(<FlightSearchPanel />);

    await user.click(screen.getByRole("tab", { name: "One Way" }));
    await chooseAirport(user, "From", "BOG", /Bogot/);
    await chooseAirport(user, "To", "MIA", /Miami/);
    await chooseDate(user, "Departure", "January 2027", "January 15, 2027");
    await user.click(searchButton());

    expect(push).toHaveBeenCalledOnce();
    const params = submittedUrl();
    expect(push.mock.calls[0]?.[0]).toMatch(/^\/flights\/search\?/);
    expect(params.get("origin")).toBe("BOG");
    expect(params.get("destination")).toBe("MIA");
    expect(params.get("date")).toBe(panelDate(2027, 0, 15));
    expect(params.get("returnDate")).toBeNull();
    expect(params.get("tripType")).toBe("one_way");
    expect(params.get("cabin")).toBe("economy");
    expect(params.get("adults")).toBe("1");
    expect(params.get("children")).toBe("0");
    expect(params.get("infants")).toBe("0");
  });

  it("navigates a round trip with passengers and cabin", async () => {
    const user = userEvent.setup();
    render(<FlightSearchPanel />);

    await chooseAirport(user, "From", "BOG", /Bogot/);
    await chooseAirport(user, "To", "MIA", /Miami/);
    await chooseDate(user, "Departure", "January 2027", "January 15, 2027");
    await chooseDate(user, "Return", "January 2027", "January 20, 2027");

    await user.click(screen.getByRole("button", { name: /passengers and class/i }));
    const passengers = screen.getByRole("dialog", { name: "Select passengers and cabin class" });
    await user.click(within(passengers).getByRole("button", { name: "Increase Children count" }));
    await user.click(within(passengers).getByRole("button", { name: "Increase Infants count" }));
    await user.click(within(passengers).getByRole("button", { name: "Business" }));
    await user.click(within(passengers).getByRole("button", { name: "Done" }));

    expect(screen.getByRole("button", { name: /passengers and class: 3 passengers · business/i })).toBeInTheDocument();
    await user.click(searchButton());

    const params = submittedUrl();
    expect(params.get("origin")).toBe("BOG");
    expect(params.get("destination")).toBe("MIA");
    expect(params.get("date")).toBe(panelDate(2027, 0, 15));
    expect(params.get("returnDate")).toBe(panelDate(2027, 0, 20));
    expect(params.get("tripType")).toBe("round_trip");
    expect(params.get("cabin")).toBe("business");
    expect(params.get("adults")).toBe("1");
    expect(params.get("children")).toBe("1");
    expect(params.get("infants")).toBe("1");
  });

  it("does not navigate a multi-city search", async () => {
    const user = userEvent.setup();
    render(<FlightSearchPanel />);

    await user.click(screen.getByRole("tab", { name: "Multi-city" }));

    expect(screen.getByText("Coming soon")).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Multi-city search coming soon" });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(push).not.toHaveBeenCalled();
  });
});
