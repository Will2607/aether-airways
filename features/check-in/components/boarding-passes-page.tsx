"use client";
import Link from "next/link";
import { CheckCircleIcon, PrinterIcon, ArrowLeftIcon, PlaneIcon } from "@/shared/icons";
import { Typography } from "@/shared/ui/typography";
import { Button } from "@/shared/ui/button";
import { useCheckIn } from "@/features/check-in/hooks/use-check-in";
import { BoardingPassCard } from "@/features/check-in/components/boarding-pass-card";
import { urlSafeFlightNumber } from "@/features/flight-status/utils/flight-status.utils";
import { useTripByRef } from "@/features/trips/hooks/use-trip";
import { formatDate } from "@/shared/utils/format-date";

interface BoardingPassesPageProps {
  bookingRef: string;
}

function NotFound({ bookingRef }: { bookingRef: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 px-4 text-center">
      <Typography variant="heading-md" className="text-white">Check-in not found</Typography>
      <Typography variant="body" color="muted">
        No check-in record for{" "}
        <span className="font-mono font-medium text-neutral-300">{bookingRef}</span>.
      </Typography>
      <div className="flex gap-3">
        <Link href="/check-in">
          <Button variant="primary">Check in now</Button>
        </Link>
        <Link href="/my-trips">
          <Button variant="outline">My Trips</Button>
        </Link>
      </div>
    </div>
  );
}

export function BoardingPassesPage({ bookingRef }: BoardingPassesPageProps) {
  const { checkIn } = useCheckIn(bookingRef);
  const { trip } = useTripByRef(bookingRef);

  if (!checkIn || checkIn.boardingPasses.length === 0) {
    return (
      <div className="min-h-screen bg-surface">
        <NotFound bookingRef={bookingRef} />
      </div>
    );
  }

  const passCount = checkIn.boardingPasses.length;
  const legs = trip?.selection.flight.legs ?? [];
  const origin = legs[0]?.origin.code ?? checkIn.boardingPasses[0]?.origin ?? "";
  const destination = legs[legs.length - 1]?.destination.code ?? checkIn.boardingPasses[passCount - 1]?.destination ?? "";
  const departureDate = trip?.selection.searchContext.departureDate ?? checkIn.boardingPasses[0]?.departureDate ?? "";
  const statusFlight = legs[0]?.flightNumber ?? checkIn.boardingPasses[0]?.flightNumber ?? "";

  return (
    <div className="min-h-screen bg-surface print:min-h-0 print:bg-white">
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:px-8 print:max-w-none print:px-0 print:py-0">
        {/* Header — screen only. Printed output is the passes themselves. */}
        <div className="mb-8 space-y-3 text-center print:hidden">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20"
            aria-hidden="true"
          >
            <CheckCircleIcon className="h-7 w-7 text-emerald-400" />
          </div>
          <Typography as="h1" variant="heading-xl" className="text-white">
            Check-in complete!
          </Typography>
          <Typography variant="body" color="muted">
            {passCount === 1 ? "Your boarding pass is ready." : `${passCount} boarding passes are ready.`}
          </Typography>

          {/* Flight summary chip */}
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-neutral-800 bg-card px-4 py-1.5 text-sm text-neutral-300">
            <PlaneIcon className="h-4 w-4 text-aether-300" aria-hidden="true" />
            {origin} → {destination} ·{" "}
            {formatDate(departureDate, "medium")}
          </div>
        </div>

        {/* Actions */}
        <div className="mb-8 flex flex-wrap items-center justify-center gap-3 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-xl border border-line px-4 py-2 text-sm font-medium text-neutral-300 transition-colors hover:border-neutral-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aether-300"
          >
            <PrinterIcon className="h-4 w-4" aria-hidden="true" />
            Print boarding passes
          </button>
          {statusFlight && (
            <Link href={`/flight-status/${urlSafeFlightNumber(statusFlight)}`}>
              <Button variant="outline" size="sm">
                <PlaneIcon className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                View flight status
              </Button>
            </Link>
          )}
          <Link href={`/my-trips/${bookingRef}`}>
            <Button variant="outline" size="sm">View trip</Button>
          </Link>
          <Link href="/my-trips">
            <Button variant="ghost" size="sm">
              <ArrowLeftIcon className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              My Trips
            </Button>
          </Link>
        </div>

        {/* Boarding passes */}
        <div className="boarding-passes space-y-6" aria-label="Boarding passes">
          {checkIn.boardingPasses.map((pass) => (
            <BoardingPassCard key={pass.id} pass={pass} />
          ))}
        </div>

        {/* Limitation note */}
        <p className="mt-8 text-center text-xs text-ink-muted print:hidden">
          These boarding passes are mock documents for demo purposes only and are not valid for travel.
        </p>
      </div>
    </div>
  );
}
