"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AuthModal } from "@/components/auth-modal";
import styles from "./abonnement.module.css";

export function RequestAccessButton({ featured = false }: { featured?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={featured ? styles.featuredCta : styles.planCta} onClick={() => setOpen(true)}>
      Demander un accès professionnel <span aria-hidden="true">→</span>
    </button>
    <AuthModal
      open={open}
      initialStage="access"
      onClose={() => setOpen(false)}
      onAuthenticated={async () => { router.push("/espace"); }}
      toast={() => {}}
    />
  </>;
}
