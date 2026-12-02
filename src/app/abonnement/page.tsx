import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, ClipboardPlus, HeartPulse, LockKeyhole, ShieldCheck, Sparkles, Stethoscope, UsersRound } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import styles from "./abonnement.module.css";
import { RequestAccessButton } from "./request-access-button";

export const metadata: Metadata = {
    title: "Abonnement — BTCsanté+",
    description: "Découvrez les abonnements professionnels BTCsanté+ pour médecins et établissements.",
};

const plans = [
    {
        name: "Essentiel",
        amount: "15 000",
        subtitle: "Pour les médecins et cabinets",
        features: [
            "Dossiers patients accessibles avec consentement",
            "Agenda et organisation des consultations",
            "Ordonnances et documents sécurisés",
            "Gestion des accès professionnels",
            "Support client par e-mail",
        ],
        cta: "Choisir l’offre Essentiel",
        highlighted: false,
    },
    {
        name: "Professionnel",
        amount: "30 000",
        subtitle: "Pour les hôpitaux et équipes de soins",
        features: [
            "Coordination des équipes et services",
            "Gestion multi-utilisateurs d’établissement",
            "Suivi administratif et coordination clinique",
            "Tableaux de bord d’activité",
            "Assistance prioritaire et onboarding",
        ],
        cta: "Choisir l’offre Pro",
        highlighted: true,
    },
];

const benefits = [
    {
        number: "01",
        title: "Dossiers patients",
        description: "Consultez les informations partagées par les patients selon leurs consentements.",
        icon: ClipboardPlus,
    },
    {
        number: "02",
        title: "Consultations coordonnées",
        description: "Organisez les consultations et gardez une vue claire sur le suivi des patients.",
        icon: HeartPulse,
    },
    {
        number: "03",
        title: "Documents accessibles",
        description: "Consultez les ordonnances et documents partagés depuis votre espace.",
        icon: CheckCircle2,
    },
    {
        number: "04",
        title: "Accès encadrés",
        description: "Des accès adaptés au rôle de chaque acteur de santé.",
        icon: LockKeyhole,
    },
    {
        number: "05",
        title: "Accompagnement",
        description: "Une assistance incluse, avec un accompagnement prioritaire pour l’offre Pro.",
        icon: UsersRound,
    },
];

export default async function AbonnementPage() {
    const user = await getSessionUser();
    return (
        <main className={styles.page}>
            <header className={styles.header}>
                <div className={styles.headerInner}>
                    <Link href="/" className={styles.brand} aria-label="BTCsanté+ — Accueil">
                        <span className={styles.brandMark}>
                            <Image src="/images/btcsante-plus-mark.svg" alt="" width={42} height={42} priority />
                        </span>
                        <span className={styles.brandText}>
                            <strong>BTCsanté<span>+</span></strong>
                            <small>Dossier médical partagé</small>
                        </span>
                    </Link>

                    <nav className={styles.nav} aria-label="Navigation principale">
                        <Link href="/">Accueil</Link>
                        <Link href="/contact">Contact</Link>
                        <Link href="/abonnement" aria-current="page">Abonnement</Link>
                    </nav>

                    <div className={styles.headerActions}>
                        <Link href="/connexion" className={styles.loginLink}>Se connecter</Link>
                        <Link href="/inscription" className={styles.headerCta}>
                            Ouvrir mon dossier <ArrowRight size={16} aria-hidden="true" />
                        </Link>
                    </div>
                </div>
            </header>

            <section className={styles.hero} aria-labelledby="subscription-title">
                <div className={styles.heroGlow} aria-hidden="true" />
                <div className={styles.heroInner}>
                    <div className={styles.heroCopy}>
                        <span className={styles.eyebrow}>
                            <Sparkles size={15} aria-hidden="true" />
                            Des soins mieux coordonnés
                        </span>
                        <h1 id="subscription-title">
                            Des outils professionnels <span>pour mieux soigner.</span>
                        </h1>
                        <p>
                            Des abonnements conçus pour les médecins et les établissements de santé.
                            Les patients conservent gratuitement leur accès aux services de santé.
                        </p>
                        <div className={styles.heroActions}>
                            <Link href="#offres" className={styles.primaryButton}>
                                Découvrir les offres <ArrowRight size={17} aria-hidden="true" />
                            </Link>
                            <Link href="/contact" className={styles.secondaryButton}>Parler à notre équipe</Link>
                        </div>
                        <div className={styles.heroTrust}>
                            <span><ShieldCheck size={16} aria-hidden="true" /> Données protégées</span>
                            <span><CheckCircle2 size={16} aria-hidden="true" /> Paiement mobile manuel</span>
                        </div>
                    </div>

                    <aside className={styles.heroCard} aria-label="À propos de BTCsanté+">
                        <div className={styles.heroCardIcon}><Stethoscope size={22} aria-hidden="true" /></div>
                        <p className={styles.heroCardLabel}>BTCsanté+ AU QUOTIDIEN</p>
                        <h2>Un suivi plus clair, à chaque étape.</h2>
                        <p className={styles.heroCardText}>
                            Des outils de coordination destinés aux médecins et établissements.
                        </p>
                        <div className={styles.heroCardDivider} />
                        <div className={styles.trialLine}>
                            <span className={styles.trialIcon}><Check size={16} aria-hidden="true" /></span>
                            <span><strong>Pour les professionnels</strong><small>Les patients ne paient pas d’abonnement</small></span>
                        </div>
                    </aside>
                </div>
            </section>

            <section className={styles.plansSection} id="offres" aria-labelledby="plans-title">
                <div className={styles.sectionHeading}>
                    <span className={styles.sectionEyebrow}>NOS ABONNEMENTS</span>
                    <h2 id="plans-title">Choisissez votre formule</h2>
                    <p>Choisissez une offre, puis réglez par Celtiis, MTN MoMo ou Moov Money.</p>
                </div>

                <div className={styles.planGrid}>
                    {plans.map((plan) => (
                        <article
                            key={plan.name}
                            className={`${styles.planCard} ${plan.highlighted ? styles.planCardFeatured : ""}`}
                        >
                            {plan.highlighted && <span className={styles.popularBadge}>Pour les équipes</span>}
                            <div className={styles.planTop}>
                                <div>
                                    <p className={styles.planName}>{plan.name}</p>
                                    <p className={styles.planSubtitle}>{plan.subtitle}</p>
                                </div>
                                <span className={styles.planIcon}>
                                    {plan.highlighted
                                        ? <UsersRound size={20} aria-hidden="true" />
                                        : <HeartPulse size={20} aria-hidden="true" />}
                                </span>
                            </div>

                            <div className={styles.price}>
                                <span className={styles.priceAmount}>{plan.amount}</span>
                                <span className={styles.priceCurrency}>FCFA <small>/ 30 jours</small></span>
                            </div>

                            <div className={styles.featureDivider} />
                            <p className={styles.includedLabel}>CE QUI EST INCLUS</p>
                            <ul className={styles.featureList}>
                                {plan.features.map((feature) => (
                                    <li key={feature}>
                                        <span className={styles.featureCheck}><Check size={13} aria-hidden="true" /></span>
                                        <span>{feature}</span>
                                    </li>
                                ))}
                            </ul>

                            {user?.role === "doctor" || user?.role === "hospital"
                                ? <Link href={`/abonnement/paiement?plan=${plan.name === "Essentiel" ? "essentiel" : "professionnel"}`} className={plan.highlighted ? styles.featuredCta : styles.planCta}>
                                    {plan.cta} <ArrowRight size={16} aria-hidden="true" />
                                </Link>
                                : user?.role === "patient"
                                    ? <Link href="/espace" className={plan.highlighted ? styles.featuredCta : styles.planCta}>L’espace patient est gratuit <ArrowRight size={16} aria-hidden="true" /></Link>
                                    : user?.role === "admin"
                                        ? <Link href="/espace" className={plan.highlighted ? styles.featuredCta : styles.planCta}>Retour à l’administration <ArrowRight size={16} aria-hidden="true" /></Link>
                                        : <RequestAccessButton featured={plan.highlighted} />}
                        </article>
                    ))}
                </div>
                <p className={styles.pricingNote}>
                    Demande d’accès puis validation par l’administration ; identifiants temporaires et 30 jours d’essai gratuit après approbation. À la fin de l’essai, l’abonnement est requis pour continuer. Les patients gardent un accès gratuit.
                </p>
            </section>

            <section className={styles.benefitsSection} aria-labelledby="benefits-title">
                <div className={styles.benefitsInner}>
                    <div className={styles.sectionHeading}>
                        <span className={styles.sectionEyebrow}>L’ESSENTIEL, BIEN PENSÉ</span>
                        <h2 id="benefits-title">Votre pratique, mieux organisée.</h2>
                        <p>Des outils professionnels pour faciliter le suivi et la coordination des soins.</p>
                    </div>
                    <div className={styles.benefitGrid}>
                        {benefits.map(({ number, title, description, icon: Icon }) => (
                            <article className={styles.benefitCard} key={number}>
                                <div className={styles.benefitTop}>
                                    <span className={styles.benefitIcon}><Icon size={20} aria-hidden="true" /></span>
                                    <span className={styles.benefitNumber}>{number}</span>
                                </div>
                                <h3>{title}</h3>
                                <p>{description}</p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className={styles.securitySection} aria-labelledby="security-title">
                <div className={styles.securityPanel}>
                    <div className={styles.securityCopy}>
                        <span className={styles.securityEyebrow}>
                            <ShieldCheck size={16} aria-hidden="true" /> CONFIANCE & SÉCURITÉ
                        </span>
                        <h2 id="security-title">Vos informations de santé restent au cœur de nos priorités.</h2>
                        <p>
                            BTCsanté+ encadre l’accès aux informations selon le rôle de chacun et
                            place le consentement au centre du partage des données.
                        </p>
                        <Link href="/confidentialite" className={styles.securityLink}>
                            Comprendre vos droits <ArrowRight size={16} aria-hidden="true" />
                        </Link>
                    </div>
                    <div className={styles.securityPoints}>
                        <div>
                            <span className={styles.securityPointIcon}><LockKeyhole size={18} aria-hidden="true" /></span>
                            <span><strong>Accès encadrés</strong><small>Les accès sont définis selon les rôles.</small></span>
                        </div>
                        <div>
                            <span className={styles.securityPointIcon}><ShieldCheck size={18} aria-hidden="true" /></span>
                            <span><strong>Consentement au centre</strong><small>Vous gardez la maîtrise du partage de vos données.</small></span>
                        </div>
                    </div>
                </div>
            </section>

            <footer className={styles.footer}>
                <Link href="/" className={styles.footerBrand}>BTCsanté<span>+</span></Link>
                <p>Votre santé, connectée.</p>
                <div>
                    <Link href="/contact">Contact</Link>
                    <Link href="/confidentialite">Confidentialité</Link>
                </div>
            </footer>
        </main>
    );
}
