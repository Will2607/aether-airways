import type { ReactNode } from "react";
import { Navbar } from "@/shared/layout/navbar";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Navbar variant="solid" />
      <div id="main-content" className="pt-16 lg:pt-20 print:pt-0">
        {children}
      </div>
    </>
  );
}
