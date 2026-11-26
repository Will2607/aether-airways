"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CheckIcon, GlobeIcon } from "@/shared/icons";
import { Badge } from "@/shared/ui/badge";
import { cn } from "@/lib/utils";

const LANGUAGES = [
  { code: "en", label: "English",    status: "Current language", available: true  },
  { code: "es", label: "Spanish",    status: "Coming soon",      available: false },
  { code: "fr", label: "French",     status: "Coming soon",      available: false },
  { code: "de", label: "German",     status: "Coming soon",      available: false },
  { code: "it", label: "Italian",    status: "Coming soon",      available: false },
  { code: "pt", label: "Portuguese", status: "Coming soon",      available: false },
] as const;

interface LanguageMenuProps {
  placement?: "bottom" | "top";
  align?: "start" | "end";
}

export function LanguageMenu({
  placement = "bottom",
  align = "end",
}: LanguageMenuProps) {
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    itemRefs.current[activeIndex]?.focus({ preventScroll: true });
  }, [open, activeIndex]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  function openAt(index: number) {
    setActiveIndex(index);
    setOpen(true);
  }

  function closeToTrigger() {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }

  function onTriggerKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openAt(0);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      openAt(LANGUAGES.length - 1);
    }
  }

  function onMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % LANGUAGES.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + LANGUAGES.length) % LANGUAGES.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(LANGUAGES.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (LANGUAGES[activeIndex]?.available) closeToTrigger();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        className={cn(
          "flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-neutral-400 transition-colors",
          "hover:text-white hover:bg-white/10",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aether-500",
          open && "bg-white/10 text-white"
        )}
        aria-label="Change language"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => (open ? setOpen(false) : openAt(0))}
        onKeyDown={onTriggerKeyDown}
      >
        <GlobeIcon className="h-4 w-4" aria-hidden="true" />
        <span>EN</span>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Languages"
          aria-orientation="vertical"
          onKeyDown={onMenuKeyDown}
          className={cn(
            "absolute z-50 w-64 max-w-[calc(100vw-2rem)] max-h-[min(20rem,60vh)] overflow-y-auto",
            "rounded-2xl border border-neutral-700 bg-elevated py-1.5 shadow-2xl",
            placement === "bottom" ? "top-full mt-2" : "bottom-full mb-2",
            align === "end" ? "right-0" : "left-0"
          )}
        >
          {LANGUAGES.map((language, index) => (
            <button
              key={language.code}
              ref={(node) => {
                itemRefs.current[index] = node;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={language.available}
              aria-disabled={language.available ? undefined : true}
              tabIndex={index === activeIndex ? 0 : -1}
              className={cn(
                "flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm",
                "focus-visible:outline-none focus-visible:bg-white/10",
                language.available
                  ? "text-white"
                  : "cursor-not-allowed text-neutral-500"
              )}
              onClick={() => {
                if (language.available) closeToTrigger();
              }}
            >
              <span className="flex min-w-0 items-center gap-2">
                <CheckIcon
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    language.available ? "text-aether-400" : "invisible"
                  )}
                  aria-hidden="true"
                />
                <span className="font-medium">{language.label}</span>
              </span>
              {language.available ? (
                <span className="shrink-0 text-xs text-aether-300">
                  {language.status}
                </span>
              ) : (
                <Badge variant="secondary" size="sm">
                  {language.status}
                </Badge>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
