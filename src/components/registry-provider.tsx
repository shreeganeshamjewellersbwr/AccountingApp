"use client";

import { setRegistry, type PurityOption, type Segment } from "@/lib/segments";

/**
 * Makes the shop's segments and purity choices (sent by the server) current on the screen.
 * It sets them while rendering, before any child reads them; the lists are shop-wide.
 */
export function RegistryProvider({ segments, purity, children }: { segments: Segment[]; purity: PurityOption[]; children: React.ReactNode }) {
  setRegistry({ segments, purity });
  return children;
}
