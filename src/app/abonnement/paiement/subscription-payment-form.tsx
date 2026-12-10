"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock3, Copy, LockKeyhole, Smartphone } from "lucide-react";
import type { SubscriptionPayment } from "@/lib/types";
import { sessionHeaders, setSessionToken } from "@/lib/session-client";
import styles from "./payment.module.css";

type Plan = "essentiel" | "professionnel";
type Provider = "celtiis" | "mtn" | "moov";
const plans: Record<string, { title: string; amount: number }> = {
  essentiel: { title: "Essentiel", amount: 15000 },
  professionnel: { title: "Professionnel", amount: 30000 },
};
const providers: { id: Provider; name: string; number: string; short: string }[] = [
  { id: "celtiis", name: "Celtiis", number: "0143244204", short: "C" },
  { id: "mtn", name: "MTN MoMo", number: "0161791967", short: "M" },
  { id: "moov", name: "Moov Money", number: "0191952068", short: "M" },
];
const formatAmount = (amount: number) => new Intl.NumberFormat("fr-FR").format(amount);

export function SubscriptionPaymentForm({ accountRole, initialPlan, history, subscription, embedded = false, onRefresh }: { accountRole: "doctor" | "hospital"; initialPlan: Plan; history: SubscriptionPayment[]; subscription: { active: boolean; isTrial: boolean; validUntil: string | null } | null; embedded?: boolean; onRefresh: () => void }) {
  const router = useRouter();
  const [plan, setPlan] = useState<Plan>(initialPlan);
  const [provider, setProvider] = useState<Provider>("celtiis");
  const [senderPhone, setSenderPhone] = useState("");
  const [transactionReference, setTransactionReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [confirmation, setConfirmation] = useState<SubscriptionPayment | null>(null);
  const selectedProvider = providers.find((item) => item.id === provider)!;
  const pending = history.some((item) => item.status === "en attente");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/actions", {
        method: "POST",
        headers: sessionHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ action: "submitSubscriptionPayment", plan, provider, senderPhone, transactionReference }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Impossible d’envoyer la référence.");
      setConfirmation(result.subscriptionPayment as SubscriptionPayment);
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Connexion impossible. Réessayez."); }
    finally { setBusy(false); }
  };

  const copyNumber = async () => {
    try { await navigator.clipboard.writeText(selectedProvider.number); setCopyMessage("Numéro copié."); }
    catch { setCopyMessage("Copie indisponible : vous pouvez sélectionner le numéro affiché."); }
  };

  const logout = async () => {
    try {
      const response = await fetch("/api/auth", { method: "POST", headers: sessionHeaders({ "Content-Type": "application/json" }), body: JSON.stringify({ action: "logout" }) });
      if (!response.ok) throw new Error("Déconnexion impossible.");
      setSessionToken(null);
      router.replace("/connexion");
      router.refresh();
    } catch { setLogoutError("Déconnexion impossible. Vérifiez votre connexion et réessayez."); }
  };

  if (confirmation) return <div className={`${styles.page} ${embedded ? styles.embedded : ""}`}><section className={`${styles.formCard} ${styles.successCard}`} data-rise>
    <div className={styles.successIcon}><CheckCircle2 size={28} /></div><p className={styles.eyebrow}>RÉFÉRENCE ENVOYÉE</p>
    <h1>Merci, on s’en occupe.</h1><p>Votre demande est en attente. Notre équipe doit vérifier le transfert avant d’activer votre abonnement.</p>
    <div className={styles.summary}><span>Référence <strong>{confirmation.transactionReference}</strong></span><span>Offre <strong>{plans[confirmation.plan]?.title || confirmation.plan}</strong></span><span>Montant <strong>{formatAmount(confirmation.amount)} FCFA</strong></span><span>Opérateur <strong>{providers.find((item) => item.id === confirmation.provider)?.name}</strong></span></div>
    <button type="button" onClick={onRefresh} className={styles.primaryButton}>Voir mes demandes <ArrowRight size={16} /></button>
  </section></div>;

  return <div className={`${styles.page} ${embedded ? styles.embedded : ""}`}><div className={styles.shell}>
    {!embedded && <div className={styles.accountLinks}>{subscription?.active && <Link href="/espace" className={styles.backLink}><ArrowLeft size={15} /> Retour à mon espace</Link>}<button type="button" className={styles.backLink} onClick={() => { void logout(); }}>Se déconnecter</button></div>}
    <header className={styles.heading} data-rise><p className={styles.eyebrow}>ABONNEMENT · COMPTE {accountRole === "doctor" ? "MÉDECIN" : "ÉTABLISSEMENT"}</p><h1>Mon abonnement.</h1><p>Choisissez votre formule, effectuez votre transfert puis envoyez sa référence. Notre équipe vérifie votre paiement.</p></header>
    {logoutError && <p className={styles.error} role="alert">{logoutError}</p>}
    {subscription && <section className={styles.subscriptionStatus} aria-label="Statut de votre abonnement" data-rise><strong>{subscription.active ? (subscription.isTrial ? "Essai gratuit actif" : "Abonnement actif") : "Aucun abonnement actif"}</strong><span>{subscription.active && subscription.validUntil ? `Valable jusqu’au ${new Intl.DateTimeFormat("fr-FR").format(new Date(subscription.validUntil))}` : "Choisissez une formule pour retrouver l’accès aux fonctions professionnelles."}</span></section>}
    <div className={styles.columns}>
      <div className={styles.mainColumn}>
        <section className={styles.formCard} data-rise>
          <div className={styles.sectionTitle}><span>01</span><div><h2>Préparez votre transfert</h2><p>Choisissez votre offre et votre opérateur.</p></div></div>
          <label className={styles.field}><span>Votre offre</span><select value={plan} onChange={(event) => setPlan(event.target.value as Plan)}><option value="essentiel">Essentiel — 15 000 FCFA / 30 jours</option><option value="professionnel">Professionnel — 30 000 FCFA / 30 jours</option></select></label>
          <fieldset className={styles.providers}><legend>Votre opérateur Mobile Money</legend><div className={styles.providerGrid}>{providers.map((item) => <label key={item.id} className={`${styles.provider} ${provider === item.id ? styles.providerSelected : ""}`}>
            <input type="radio" name="provider" value={item.id} checked={provider === item.id} onChange={() => { setProvider(item.id); setCopyMessage(""); }} /><span className={`${styles.providerIcon} ${styles[item.id]}`}>{item.short}</span><strong>{item.name}</strong><span className={styles.radioMark} aria-hidden="true">{provider === item.id && <Check size={12} />}</span>
          </label>)}</div></fieldset>
          <div className={styles.transferBox}><div className={styles.transferHeading}><span><Smartphone size={17} /> À ENVOYER DEPUIS VOTRE TÉLÉPHONE</span><strong>{formatAmount(plans[plan].amount)} FCFA</strong></div><div className={styles.recipient}><div><small>Numéro {selectedProvider.name}</small><strong>{selectedProvider.number}</strong></div><button type="button" className={styles.copyButton} onClick={copyNumber}><Copy size={15} /> Copier</button></div><p className={styles.copyMessage} role="status">{copyMessage || "Utilisez le menu officiel de votre opérateur, puis conservez votre reçu."}</p></div>
        </section>
        <section className={styles.formCard} data-rise>
          <div className={styles.sectionTitle}><span>02</span><div><h2>Envoyez votre référence</h2><p>Après le transfert, renseignez les informations de votre reçu.</p></div></div>
          {pending && <div className={styles.pendingNotice}><Clock3 size={18} /><span>Une demande est déjà en attente de vérification. Consultez son statut dans l’historique ci-dessous. Actualisez cette page après validation.</span></div>}
          <form onSubmit={submit} className={styles.form}>
            <label className={styles.field}><span>Numéro ayant envoyé l’argent</span><input type="tel" inputMode="tel" autoComplete="tel" value={senderPhone} onChange={(event) => setSenderPhone(event.target.value)} placeholder="+229 01 00 00 00 00" minLength={8} maxLength={20} required /></label>
            <label className={styles.field}><span>Référence de transaction</span><input value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} placeholder="La référence indiquée sur votre reçu" minLength={5} maxLength={100} required /><small>Vous la trouverez dans votre reçu ou votre SMS de confirmation.</small></label>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <button className={styles.primaryButton} disabled={busy || pending}>{busy ? "Envoi en cours…" : "Envoyer pour vérification"}<ArrowRight size={16} /></button>
          </form>
        </section>
      </div>
      <aside className={styles.sideCard}><p className={styles.sideEyebrow}>VOTRE RÉCAPITULATIF</p><h2>Offre {plans[plan].title}</h2><p>Compte {accountRole === "doctor" ? "médecin" : "établissement"}</p><div className={styles.sideDivider} /><div className={styles.sideRow}><span>Durée</span><strong>30 jours</strong></div><div className={styles.sideRow}><span>Opérateur</span><strong>{selectedProvider.name}</strong></div><div className={styles.sideDivider} /><div className={styles.sideRow}><span>À transférer</span><strong className={styles.sideAmount}>{formatAmount(plans[plan].amount)} <small>FCFA</small></strong></div>
        <div className={styles.verification}><Clock3 size={17} /><span><strong>Vérification manuelle</strong>Votre abonnement sera activé après contrôle du transfert par l’administration.</span></div>
        <div className={styles.security}><LockKeyhole size={16} /><span>Ne partagez jamais votre code PIN ou OTP sur ce site.</span></div>
      </aside>
    </div>
    {history.length > 0 && <section className={styles.historyCard} data-rise><div className={styles.historyHeading}><div><p className={styles.eyebrow}>SUIVI</p><h2>Vos demandes</h2></div><span>Les 10 dernières</span></div><div className={styles.historyList}>{history.map((item) => <div className={styles.historyRow} key={item.id}><span><strong>{plans[item.plan]?.title || item.plan}</strong><small>{providers.find((entry) => entry.id === item.provider)?.name || item.provider} · {formatAmount(item.amount)} FCFA · {item.transactionReference}</small></span><span className={styles.historyStatus}>{item.status === "validé" && item.validUntil ? `Validé · échéance le ${new Intl.DateTimeFormat("fr-FR").format(new Date(item.validUntil))}` : item.status === "en attente" ? "Vérification en cours" : "Refusé"}</span></div>)}</div></section>}
  </div></div>;
}
