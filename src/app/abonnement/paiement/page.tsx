import { redirect } from "next/navigation";

// Preserve existing links while keeping subscription management in the account area.
export default async function LegacySubscriptionPaymentPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams;
  redirect(plan === "professionnel" ? "/espace/abonnement?plan=professionnel" : "/espace/abonnement");
}
