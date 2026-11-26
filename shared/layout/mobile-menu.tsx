"use client";

import { useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { XIcon } from "@/shared/icons";
import { FLIGHT_SEARCH_HREF, NAV_LINKS } from "@/constants/navigation";
import { buttonVariants } from "@/shared/ui/button";
import { Logo } from "./logo";
import { LanguageMenu } from "./language-menu";

interface MobileMenuProps {
  open: boolean;
  onClose: () => void;
  onLogin: () => void;
}

export function MobileMenu({ open, onClose, onLogin }: MobileMenuProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={onClose}
            aria-hidden="true"
          />

          {/* Drawer */}
          <motion.div
            key="drawer"
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 32, stiffness: 320 }}
            className="fixed top-0 right-0 bottom-0 z-50 w-[min(320px,90vw)] bg-card border-l border-neutral-800 flex flex-col lg:hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-800">
              <Logo size="sm" />
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close navigation menu"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>

            {/* Links */}
            <nav
              className="flex-1 p-5 space-y-1 overflow-y-auto"
              aria-label="Mobile navigation"
            >
              {NAV_LINKS.map((link, i) => (
                <motion.div
                  key={link.href}
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.06 + i * 0.05, duration: 0.25 }}
                >
                  <Link
                    href={link.href}
                    onClick={onClose}
                    className="flex items-center px-4 py-3 rounded-xl text-neutral-300 hover:text-white hover:bg-white/5 transition-colors font-medium text-sm"
                  >
                    {link.label}
                  </Link>
                </motion.div>
              ))}
            </nav>

            {/* Auth */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.25 }}
              className="p-5 border-t border-neutral-800 space-y-3"
            >
              <LanguageMenu placement="top" align="start" />
              <button
                type="button"
                onClick={onLogin}
                aria-haspopup="dialog"
                className={buttonVariants({ variant: "secondary", size: "md", className: "w-full justify-center" })}
              >
                Login
              </button>
              <Link
                href={FLIGHT_SEARCH_HREF}
                onClick={onClose}
                className={buttonVariants({ variant: "primary", size: "md", className: "w-full justify-center" })}
              >
                Book now
              </Link>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
