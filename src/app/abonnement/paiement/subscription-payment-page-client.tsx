"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { sessionHeaders } from "@/lib/session-client";
import type { SubscriptionPayment } from "@/lib/types";
import { SubscriptionPaymentForm } from "./subscription-payment-form";
import styles from "./payment.module.css";

type Subscription = { active: boolean; isTrial: boolean; validUntil: string | null };
type State = { status: "loading" | "unauthenticated" | "unavailable" } | { status: "ready"; role: string; history: SubscriptionPayment[]; subscription: Subscription | null };
export function SubscriptionPaymentPageClient({ initialPlan, embedded = false }: { initialPlan: "essentiel" | "professionnel"; embedded?: boolean }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    fetch("/api/subscription", { headers: sessionHeaders(), cache: "no-store" }).then(async (response) => {
      if (!active) return;
      if (response.status === 401) { setState({ status: "unauthenticated" }); return; }
      if (!response.ok) { setState({ status: "unavailable" }); return; }
      const result = await response.json();
      if (active) setState({ status: "ready", role: result.role, history: result.history, subscription: result.subscription ?? null });
    }).catch(() => { if (active) setState({ status: "unavailable" }); });
    return () => { active = false; };
  }, [attempt]);
  if (state.status === "ready" && (state.role === "doctor" || state.role === "hospital")) return <SubscriptionPaymentForm accountRole={state.role} initialPlan={initialPlan} history={state.history} subscription={state.subscription} embedded={embedded} onRefresh={() => { setState({ status: "loading" }); setAttempt((n) => n + 1); }} />;
  return <div className={`${styles.page} ${embedded ? styles.embedded : ""}`}><section className={styles.noticeCard} aria-live="polite">
    {state.status === "loading" ? <><h1>Un instant…</h1><p>Chargement de votre espace de paiement.</p></> : state.status === "unavailable" ? <><h1>Connexion indisponible</h1><p>Impossible de charger votre espace de paiement. Vérifiez votre connexion et réessayez.</p><button className={styles.primaryButton} onClick={() => { setState({ status: "loading" }); setAttempt((n) => n + 1); }}>Réessayer</button></> : state.status === "unauthenticated" ? <><h1>Connectez-vous pour continuer</h1><p>Les abonnements sont réservés aux comptes médecins et établissements.</p><Link className={styles.primaryButton} href="/connexion">Se connecter</Link></> : <><h1>Abonnement non disponible pour ce compte</h1><p>Les abonnements sont actuellement réservés aux médecins et aux établissements. Les patients n’ont pas besoin d’abonnement ; les autres comptes professionnels restent limités aux notifications.</p><Link className={styles.primaryButton} href="/espace">Retour à mon espace</Link></>}
    <Link className={styles.backLink} href="/abonnement">Retour aux offres</Link>
  </section></div>;
}
