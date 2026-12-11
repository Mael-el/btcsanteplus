"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { AyabaPanel } from "@/components/ayaba-assistant";

/**
 * Raccourcis permanents du site public : AYABA.
 */
export function SiteShortcuts() {
  const pathname = usePathname();
  if (pathname.startsWith("/espace")) return null;
  return <PublicShortcuts />;
}

export function PublicShortcuts() {
  const [ayabaOpen, setAyabaOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="ayaba-launcher"
        onClick={() => setAyabaOpen(true)}
        aria-label="Ouvrir AYABA, assistante BTCsanté+"
      >
        AYABA
      </button>

      <AyabaPanel open={ayabaOpen} onClose={() => setAyabaOpen(false)} />
    </>
  );
}
