"use client";

import { usePathname } from "next/navigation";
import { SiteFooter } from "./landing/Closing";

export default function FooterSwitch() {
  return usePathname() === "/" ? null : <SiteFooter />;
}
