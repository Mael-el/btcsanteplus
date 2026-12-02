import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { getSessionUser } from "@/lib/auth";
import { subscriptionPayments } from "@/db/schema";
import { SubscriptionPaymentForm } from "./subscription-payment-form";
import styles from "./payment.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Paiement d’abonnement — BTCsanté+",
  description: "Réglez votre abonnement professionnel par transfert mobile money.",
};

export default async function SubscriptionPaymentPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const [{ plan }, user] = await Promise.all([searchParams, getSessionUser()]);
  if (!user) {
    return <main className={styles.page}><section className={styles.noticeCard}>
      <h1>Connectez-vous pour continuer</h1>
      <p>Les abonnements sont réservés aux comptes médecins et établissements. Connectez-vous avec votre compte professionnel pour effectuer un paiement.</p>
      <Link className={styles.primaryButton} href="/connexion">Se connecter</Link>
      <Link className={styles.backLink} href="/abonnement">Retour aux offres</Link>
    </section></main>;
  }
  if (!["doctor", "hospital"].includes(user.role)) {
    return <main className={styles.page}><section className={styles.noticeCard}>
      <h1>Pas d’abonnement patient</h1>
      <p>L’accès patient aux services de santé n’exige aucun abonnement. Cette page est réservée aux comptes médecins et établissements.</p>
      <Link className={styles.primaryButton} href="/espace">Retour à mon espace</Link>
    </section></main>;
  }
  const history = await db.select().from(subscriptionPayments).where(eq(subscriptionPayments.userId, user.id))
    .orderBy(desc(subscriptionPayments.createdAt)).limit(10);
  return <SubscriptionPaymentForm accountRole={user.role === "doctor" ? "doctor" : "hospital"} initialPlan={plan === "professionnel" ? "professionnel" : "essentiel"} history={history} />;
}
