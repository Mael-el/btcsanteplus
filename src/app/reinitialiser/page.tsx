import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth-forms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Réinitialiser le mot de passe — BTCsanté+", description: "Réinitialisez votre mot de passe BTCsanté+ avec un code à usage unique." };

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
