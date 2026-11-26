import type { ReactNode } from "react";
import { Footer } from "@/shared/layout/footer";
import { Navbar } from "@/shared/layout/navbar";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Navbar />
      {children}
      <Footer />
    </>
  );
}
