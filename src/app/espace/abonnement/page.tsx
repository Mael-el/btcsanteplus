import type { Metadata } from "next";
import { SubscriptionPaymentPageClient } from "@/app/abonnement/paiement/subscription-payment-page-client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mon abonnement — BTCsanté+", description: "Gérez votre abonnement professionnel." };

export default async function AccountSubscriptionPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams;
  return <SubscriptionPaymentPageClient initialPlan={plan === "professionnel" ? "professionnel" : "essentiel"} />;
}
