"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CheckCircle2, Copy, ShieldCheck } from "lucide-react";
import type { SubscriptionPayment } from "@/lib/types";
import { sessionHeaders } from "@/lib/session-client";
import styles from "./payment.module.css";

type Plan = "essentiel" | "professionnel";
type Provider = "celtiis" | "mtn" | "moov";
const plans: Record<string, { title: string; amount: number }> = {
  essentiel: { title: "Essentiel", amount: 15000 },
  professionnel: { title: "Professionnel", amount: 30000 },
};
const providers: { id: Provider; name: string; number: string }[] = [
  { id: "celtiis", name: "Celtiis", number: "0143244204" },
  { id: "mtn", name: "MTN MoMo", number: "0161791967" },
  { id: "moov", name: "Moov Money", number: "0191952068" },
];
const formatAmount = (amount: number) => new Intl.NumberFormat("fr-FR").format(amount);

export function SubscriptionPaymentForm({ accountRole, initialPlan, history }: { accountRole: "doctor" | "hospital"; initialPlan: Plan; history: SubscriptionPayment[] }) {
  const [plan, setPlan] = useState<Plan>(initialPlan);
  const [provider, setProvider] = useState<Provider>("celtiis");
  const [senderPhone, setSenderPhone] = useState("");
  const [transactionReference, setTransactionReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<SubscriptionPayment | null>(null);
  const selectedProvider = providers.find((item) => item.id === provider)!;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/actions", {
        method: "POST",
        headers: sessionHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ action: "submitSubscriptionPayment", plan, provider, senderPhone, transactionReference }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Impossible d’envoyer la référence.");
      setConfirmation(result.subscriptionPayment as SubscriptionPayment);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  };

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(selectedProvider.number);
    } catch {
      setError("Copie indisponible : sélectionnez et copiez le numéro affiché.");
    }
  };

  if (confirmation) {
    return <main className={styles.page}><section className={styles.formCard}>
      <div className={styles.successIcon}><CheckCircle2 size={26} /></div>
      <p className={styles.eyebrow}>DEMANDE ENREGISTRÉE</p>
      <h1>Vérification du transfert en cours</h1>
      <p>La référence <strong>{confirmation.transactionReference}</strong> a été transmise à l’administration. Votre abonnement ne sera activé qu’après vérification effective du transfert.</p>
      <div className={styles.summary}>
        <span>Offre <strong>{plans[confirmation.plan].title}</strong></span>
        <span>Montant <strong>{formatAmount(confirmation.amount)} FCFA</strong></span>
        <span>Opérateur <strong>{providers.find((item) => item.id === confirmation.provider)?.name}</strong></span>
      </div>
      <Link href="/espace" className={styles.primaryButton}>Retour à mon espace</Link>
    </section></main>;
  }

  return <main className={styles.page}>
    <div className={styles.shell}>
      <Link href="/abonnement" className={styles.backLink}>← Retour aux offres</Link>
      <header className={styles.heading}>
        <p className={styles.eyebrow}>PAIEMENT PROFESSIONNEL</p>
        <h1>Réglez par Mobile Money</h1>
        <p>Compte {accountRole === "doctor" ? "médecin" : "établissement"} · Transfert manuel, sans passerelle ni frais d’API.</p>
      </header>

      <div className={styles.columns}>
        <section className={styles.formCard}>
          <label className={styles.field}>
            <span>Choisissez votre offre</span>
            <select value={plan} onChange={(event) => setPlan(event.target.value as Plan)}>
              <option value="essentiel">Essentiel — 15 000 FCFA / 30 jours</option>
              <option value="professionnel">Professionnel — 30 000 FCFA / 30 jours</option>
            </select>
          </label>
          <fieldset className={styles.providers}>
            <legend>Opérateur destinataire</legend>
            {providers.map((item) => <label key={item.id} className={provider === item.id ? styles.providerSelected : styles.provider}>
              <input type="radio" name="provider" value={item.id} checked={provider === item.id} onChange={() => setProvider(item.id)} />
              <span><strong>{item.name}</strong><small>{item.number}</small></span>
            </label>)}
          </fieldset>

          <div className={styles.instructions}>
            <strong>Effectuez le transfert depuis votre téléphone</strong>
            <ol>
              <li>Ouvrez le menu officiel Mobile Money de <strong>{selectedProvider.name}</strong> sur votre téléphone.</li>
              <li>Choisissez le transfert d’argent vers un numéro, puis saisissez <strong>{selectedProvider.number}</strong>.</li>
              <li>Envoyez exactement <strong>{formatAmount(plans[plan].amount)} FCFA</strong> et conservez la référence de transaction.</li>
            </ol>
            <button type="button" className={styles.copyButton} onClick={copyNumber}><Copy size={15} /> Copier le numéro</button>
            <p>Les codes courts/USSD dépendent de l’opérateur et de l’offre Mobile Money. Nous ne les affichons pas sans confirmation officielle : utilisez le menu fourni par votre opérateur.</p>
          </div>

          <form onSubmit={submit} className={styles.form}>
            <label className={styles.field}><span>Numéro ayant envoyé l’argent</span>
              <input value={senderPhone} onChange={(event) => setSenderPhone(event.target.value)} placeholder="+229 01 00 00 00 00" minLength={8} maxLength={20} required />
            </label>
            <label className={styles.field}><span>Référence de transaction</span>
              <input value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} placeholder="Référence figurant sur le reçu" minLength={5} maxLength={100} required />
            </label>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <button className={styles.primaryButton} disabled={busy}>{busy ? "Envoi..." : "Envoyer pour vérification"}</button>
          </form>
        </section>

        <aside className={styles.sideCard}>
          <div className={styles.securityIcon}><ShieldCheck size={21} /></div>
          <h2>Validation humaine</h2>
          <p>La plateforme ne débite pas votre compte et ne vérifie pas automatiquement le transfert. L’administration contrôle le paiement avant d’activer l’offre.</p>
          <div className={styles.price}><span>{formatAmount(plans[plan].amount)}</span> FCFA <small>/ 30 jours</small></div>
          <p className={styles.warning}>Ne confirmez jamais votre code PIN Mobile Money ni votre code OTP sur ce site. Aucun mot de passe de paiement ne vous sera demandé.</p>
        </aside>
      </div>
      {history.length > 0 && <section className={styles.historyCard}>
        <h2>Historique de mes abonnements</h2>
        <div className={styles.historyList}>{history.map((item) => <div className={styles.historyRow} key={item.id}>
          <span><strong>{plans[item.plan].title}</strong><small>{providers.find((entry) => entry.id === item.provider)?.name} · {formatAmount(item.amount)} FCFA · {item.transactionReference}</small></span>
          <span className={styles.historyStatus}>{item.status === "validé" && item.validUntil ? `Actif jusqu’au ${new Intl.DateTimeFormat("fr-FR").format(new Date(item.validUntil))}` : item.status === "en attente" ? "Vérification en cours" : "Refusé"}</span>
        </div>)}</div>
      </section>}
    </div>
  </main>;
}
