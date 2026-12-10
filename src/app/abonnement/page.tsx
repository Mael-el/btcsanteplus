import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock3, HeartPulse, LockKeyhole, Smartphone, Sparkles, Stethoscope, UsersRound } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import styles from "./abonnement.module.css";

export const metadata: Metadata = {
  title: "Abonnement — BTCsanté+",
  description: "Des offres simples pour les médecins et établissements de santé.",
};

const plans = [
  { id: "essentiel", name: "Essentiel", price: "15 000", audience: "Médecins & cabinets", description: "Pour accompagner votre pratique au quotidien.", icon: Stethoscope, featured: false },
  { id: "professionnel", name: "Professionnel", price: "30 000", audience: "Établissements & équipes", description: "Pour les établissements qui coordonnent les soins.", icon: UsersRound, featured: true },
] as const;

const steps = [
  { number: "01", title: "Choisissez votre offre", description: "Connectez-vous à votre espace médecin ou établissement pour choisir votre formule." },
  { number: "02", title: "Faites votre transfert", description: "Payez depuis votre téléphone avec Celtiis, MTN MoMo ou Moov Money." },
  { number: "03", title: "Envoyez la référence", description: "Renseignez la référence du transfert. L’équipe vérifie votre paiement avant activation." },
];

export default async function AbonnementPage() {
  const user = await getSessionUser();
  return <main className={styles.page}>
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link href="/" className={styles.brand} aria-label="BTCsanté+ — Accueil">
          <Image src="/images/btcsante-plus-mark.svg" alt="" width={40} height={40} />
          <span>BTCsanté<span>+</span><small>LA SANTÉ CONNECTÉE</small></span>
        </Link>
        <nav className={styles.nav} aria-label="Navigation principale"><Link href="/">Accueil</Link><a href="#fonctionnement">Comment ça marche</a><Link href="/contact">Contact</Link></nav>
        <Link href={user ? "/espace" : "/connexion"} className={styles.headerLink}>{user ? "Mon espace" : "Se connecter"} <ArrowRight size={15} /></Link>
      </div>
    </header>

    <section className={styles.hero}>
      <div className={styles.heroInner}>
        <div className={styles.heroCopy} data-rise>
          <Link href="/" className={styles.backLink}><ArrowLeft size={15} /> Retour à l’accueil</Link>
          <p className={styles.eyebrow}><span /> LES OFFRES BTCSANTÉ+</p>
          <h1>Plus de temps pour <span>prendre soin.</span></h1>
          <p className={styles.heroText}>Des outils pour les professionnels de santé, avec un abonnement simple et un paiement depuis votre téléphone.</p>
          <div className={styles.heroActions}><a className={styles.primaryButton} href="#offres">Voir les offres <ArrowRight size={17} /></a><a className={styles.textLink} href="#fonctionnement">Comment ça marche ?</a></div>
          <div className={styles.heroNotes}><span><CheckCircle2 size={16} /> Patients : accès gratuit</span><span><Smartphone size={16} /> Paiement Mobile Money</span></div>
        </div>
        <aside className={styles.trialCard} aria-label="Essai professionnel" data-rise="right">
          <div className={styles.cardTop}><span className={styles.trialIcon}><Sparkles size={21} /></span><span className={styles.cardTag}>POUR BIEN COMMENCER</span></div>
          <div className={styles.trialNumber}>30 <span>jours</span></div>
          <h2>pour découvrir BTCsanté+</h2>
          <p>Un essai gratuit pour les médecins et les établissements, après approbation de leur demande.</p>
          <div className={styles.trialBottom}><Check size={16} /> Choisissez ensuite depuis votre espace</div>
        </aside>
      </div>
    </section>

    <section className={styles.plansSection} id="offres">
      <div className={styles.sectionHeader} data-rise><div><p className={styles.sectionEyebrow}>DES OFFRES QUI VOUS RESSEMBLENT</p><h2>Choisissez votre formule.</h2><p>Un tarif clair pour 30 jours. Les patients n’ont pas besoin d’abonnement.</p></div><span className={styles.sectionBadge}><Clock3 size={15} /> 30 jours par période</span></div>
      <div className={styles.planGrid}>
        {plans.map((plan) => <article className={`${styles.planCard} ${plan.featured ? styles.featured : ""}`} key={plan.id} data-rise>
          <div className={styles.planTop}><span className={styles.planIcon}><plan.icon size={21} /></span><span className={styles.audience}>{plan.audience}</span></div>
          <h3>{plan.name}</h3><p className={styles.planDescription}>{plan.description}</p>
          <p className={styles.price}><strong>{plan.price}</strong><span>FCFA <small>/ 30 jours</small></span></p>
          <div className={styles.planDivider} />
          <ul className={styles.planList}><li><Check size={16} /> Accès selon votre rôle et les autorisations de soins</li><li><Check size={16} /> Paiement depuis votre téléphone</li><li><Check size={16} /> Vérification par notre équipe</li></ul>
        </article>)}
      </div>
      <p className={styles.planNote}>La souscription se fait dans votre espace connecté, rubrique « Mon abonnement ». Les fonctionnalités accessibles dépendent du rôle du compte et, pour les dossiers, du consentement du patient.</p>
    </section>

    <section className={styles.howSection} id="fonctionnement">
      <div className={styles.howInner}><div className={styles.howIntro} data-rise><p className={styles.sectionEyebrow}>SIMPLE COMME BONJOUR</p><h2>Trois étapes,<br />et c’est parti.</h2><p>Pas de carte bancaire à saisir. Vous effectuez votre transfert, puis notre équipe le vérifie.</p></div>
        <div className={styles.steps} data-rise>{steps.map((step) => <article key={step.number}><span>{step.number}</span><div><h3>{step.title}</h3><p>{step.description}</p></div></article>)}</div>
      </div>
    </section>

    <section className={styles.faqSection}><div className={styles.faqHeading} data-rise><p className={styles.sectionEyebrow}>UNE QUESTION ?</p><h2>On vous répond.</h2><p>Besoin d’aide ? <Link href="/contact">Contactez notre équipe <ArrowRight size={14} /></Link></p></div><div className={styles.faqList}>
      <details><summary>Comment commence l’essai gratuit ?</summary><p>Après vérification et approbation de la demande d’un médecin ou d’un établissement, un essai gratuit de 30 jours commence. À la fin, un abonnement actif est nécessaire pour continuer.</p></details>
      <details><summary>Le paiement est-il automatique ?</summary><p>Non. Vous effectuez le transfert depuis votre téléphone, puis vous nous transmettez sa référence. L’administration vérifie le paiement avant d’activer l’abonnement.</p></details>
      <details><summary>Que se passe-t-il si je paie avant la fin de ma période ?</summary><p>Après validation, les 30 jours payés s’ajoutent à la fin de votre essai ou de votre abonnement actif.</p></details>
      <details><summary>Les patients doivent-ils payer un abonnement ?</summary><p>Non, l’accès patient ne nécessite pas d’abonnement. Les comptes infirmier, pharmacien et sage-femme sont pour l’instant limités aux notifications.</p></details>
    </div></section>
    <footer className={styles.footer}><Link href="/" className={styles.footerBrand}><HeartPulse size={18} /> BTCsanté<span>+</span></Link><span>La santé, plus proche de vous.</span><div><Link href="/confidentialite"><LockKeyhole size={14} /> Confidentialité</Link><Link href="/contact">Contact</Link></div></footer>
  </main>;
}
