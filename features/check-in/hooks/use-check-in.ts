"use client";
import { useState } from "react";
import { checkInService } from "@/features/check-in/services/check-in.service";
import {
  boardingPassesChanged,
  reconcileBoardingPasses,
} from "@/features/check-in/utils/boarding-pass.utils";
import { bookingsService } from "@/features/trips/services/bookings.service";
import type { CheckInResult } from "@/features/check-in/types";

/**
 * Returns the check-in for a booking.
 * When the stored passes cover only the first segment, missing segment
 * passes are added from the persisted itinerary and saved once.
 */
export function useCheckIn(bookingRef: string): { checkIn: CheckInResult | null } {
  const [checkIn] = useState<CheckInResult | null>(() => {
    const stored = checkInService.getByRef(bookingRef);
    if (!stored) return null;

    const booking = bookingsService.getByRef(bookingRef);
    if (!booking) return stored;

    const reconciled = reconcileBoardingPasses(stored, booking);
    if (boardingPassesChanged(stored, reconciled)) {
      checkInService.save(reconciled);
    }
    return reconciled;
  });

  return { checkIn };
}
