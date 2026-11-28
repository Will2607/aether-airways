"use client";

import { useEffect, useId, useRef } from "react";
import Link from "next/link";
import { XIcon } from "@/shared/icons";
import { Button, buttonVariants } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Typography } from "@/shared/ui/typography";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

interface AccountAccessModalProps {
  open: boolean;
  onClose: () => void;
  returnFocusRef: React.RefObject<HTMLElement | null>;
}

export function AccountAccessModal({
  open,
  onClose,
  returnFocusRef,
}: AccountAccessModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const returnFocus = returnFocusRef.current;

    const focusable = () =>
      [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (element) => !element.hasAttribute("disabled")
      );

    const frame = requestAnimationFrame(() => {
      (closeRef.current ?? focusable()[0])?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown, true);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = previousOverflow;
      if (returnFocus?.isConnected) returnFocus.focus();
    };
  }, [open, onClose, returnFocusRef]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-4 sm:items-center">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <Card
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        variant="bordered"
        padding="none"
        className="relative z-10 w-full max-w-md shadow-[0_20px_60px_rgba(0,0,0,0.6)]"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aether-300"
          aria-label="Close"
        >
          <XIcon className="h-5 w-5" aria-hidden="true" />
        </button>

        <Card.Header className="pr-14">
          <Typography id={titleId} as="h2" variant="heading-md">
            Your AetherAirways account
          </Typography>
        </Card.Header>

        <Card.Body className="pt-3">
          <Typography id={descriptionId} variant="body-sm" color="secondary">
            Account access is coming soon. You can still book flights and manage
            your reservations without an account.
          </Typography>
        </Card.Body>

        <Card.Footer className="flex-col sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="primary"
            size="md"
            className="w-full sm:w-auto"
            onClick={onClose}
          >
            Continue as guest
          </Button>
          <Link
            href="/my-trips"
            onClick={onClose}
            className={buttonVariants({
              variant: "secondary",
              size: "md",
              className: "w-full justify-center sm:w-auto",
            })}
          >
            My Trips
          </Link>
        </Card.Footer>
      </Card>
    </div>
  );
}
