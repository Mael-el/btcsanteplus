"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileHeart,
  FileText,
  HeartPulse,
  Hospital,
  LockKeyhole,
  Menu,
  Newspaper,
  Phone,
  Plus,
  ShieldCheck,
  Stethoscope,
  UserRound,
  X,
} from "lucide-react";
import { AuthModal } from "@/components/auth-modal";
import { InstallAppButton } from "@/components/pwa";
import { PushNotificationControls } from "@/components/push-notifications";
import { ARTICLES } from "@/lib/news";

export function WelcomeScreen({
  authOpen,
  authStage = "login",
  onAuthClose,
  onAuthOpen,
  onAuthenticated,
  toast,
}: {
  authOpen: boolean;
  authStage?: "login" | "register" | "access";
  onAuthClose: () => void;
  onAuthOpen: (stage?: "login" | "register" | "access") => void;
  onAuthenticated: () => Promise<void>;
  toast: (message: string, type?: "success" | "error") => void;
}) {
  const featuredArticles = ARTICLES.slice(0, 3);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="public-site classic-site">
      {/* BANDEAU DE LA PLATEFORME */}
      <div className="institution-topbar">
        <div className="institution-topbar-inner">
          <div className="institution-flag-wrap">
            <span className="flag-bar green" />
            <span className="flag-bar yellow" />
            <span className="flag-bar red" />
            <strong>BTCsanté+ BÉNIN</strong>
          </div>
          <div className="institution-top-meta">
            <span><ShieldCheck size={13} /> Plateforme de coordination des soins</span>
            <span className="institution-sep">·</span>
            <span><LockKeyhole size={13} /> Conformité à vérifier</span>
          </div>
        </div>
      </div>

      {/* EN-TÊTE PRINCIPAL */}
      <header className="public-header classic-header">
        <Link href="/" className="public-logo classic-logo">
          <span className="brand-mark classic-mark logo-image-mark">
            <Image src="/images/btcsante-plus-mark.svg" alt="" width={38} height={38} />
          </span>
          <div className="logo-titles">
            <strong>BTCsanté<span>+</span></strong>
            <small>DOSSIER MÉDICAL PARTAGÉ & SOINS</small>
          </div>
        </Link>

        <nav className="classic-nav" aria-label="Navigation principale">
          <a href="#piliers">La plateforme</a>
          <a href="#actualites">Actualités</a>
          <a href="#securite">Sécurité & Droits</a>
          <a href="#inscription">Inscription</a>
          <Link href="/annuaire">Annuaire santé</Link>
          <Link href="/abonnement">Abonnement</Link>
          <Link href="/contact">Nous contacter</Link>
        </nav>

        <button
          type="button"
          className="mobile-menu-toggle"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label="Ouvrir le menu"
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      <div className={`mobile-menu-panel ${menuOpen ? "open" : ""}`}>
        <a href="#piliers" onClick={() => setMenuOpen(false)}>La plateforme</a>
        <a href="#actualites" onClick={() => setMenuOpen(false)}>Actualités</a>
        <a href="#securite" onClick={() => setMenuOpen(false)}>Sécurité & Droits</a>
        <a href="#inscription" onClick={() => setMenuOpen(false)}>Inscription</a>
        <Link href="/annuaire" onClick={() => setMenuOpen(false)}>Annuaire santé</Link>
        <Link href="/abonnement" onClick={() => setMenuOpen(false)}>Abonnement</Link>
        <Link href="/contact" onClick={() => setMenuOpen(false)}>Nous contacter</Link>
      </div>

      <main className="classic-main-shell">
        {/* HÉROS INSTITUTIONNEL CLASSIQUE */}
        <section className="classic-hero">
          <div className="classic-hero-inner">
            <div className="classic-hero-text">
              <div className="classic-kicker">
                <span className="kicker-badge">SANTÉ CONNECTÉE</span>
                <span>COORDINATION CLINIQUE & DOSSIER PARTAGÉ</span>
              </div>
              <h1>Un dossier médical partagé pour mieux coordonner les soins.</h1>
              <p className="classic-lead">
                BTCsanté+ relie les citoyens béninois, les praticiens et les établissements de
                soins autour d’un dossier médical unique. Vos consultations, ordonnances et
                résultats d’examens peuvent être consultés selon les autorisations accordées.
              </p>

              <div className="classic-hero-buttons">
                <button
                  className="btn btn-primary btn-classic-lg"
                  onClick={() => onAuthOpen("register")}
                >
                  Créer mon compte patient <ArrowRight size={16} />
                </button>
                <Link href="/abonnement" className="btn btn-outline btn-classic-lg">
                  Voir les tarifs
                </Link>
                <button
                  className="btn btn-outline btn-classic-lg"
                  onClick={() => onAuthOpen("login")}
                >
                  Accéder à mon espace
                </button>
                <button type="button" className="btn btn-outline" onClick={() => onAuthOpen("access")}>Demander un accès professionnel</button>
                <InstallAppButton />
                <PushNotificationControls />
              </div>

              <div className="classic-trust-strip">
                <div className="trust-item">
                  <ShieldCheck size={18} />
                  <div>
                    <strong>Confidentialité des données</strong>
                    <span>Consentement préalable et révocable</span>
                  </div>
                </div>
                <div className="trust-item">
                  <LockKeyhole size={18} />
                  <div>
                    <strong>Documents médicaux chiffrés</strong>
                    <span>Conformité juridique à vérifier</span>
                  </div>
                </div>
                <div className="trust-item">
                  <FileHeart size={18} />
                  <div>
                    <strong>Identifiant interne BTCsanté+</strong>
                    <span>Délivré dès l’inscription en ligne</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="classic-hero-visual">
              <div className="visual-frame">
                <Image
                  src="/images/doctor-hero.jpg"
                  alt="Illustration d’une consultation médicale"
                  width={600}
                  height={500}
                  priority
                  className="visual-img"
                />
                <div className="visual-caption">
                  <div className="caption-icon"><Hospital size={16} /></div>
                  <div>
                    <strong>Établissements de santé</strong>
                    <small>Pour la coordination entre patients et professionnels</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* LES QUATRE PILIERS DU RÉSEAU */}
        <section className="classic-section" id="piliers">
          <div className="classic-section-head">
            <span className="section-eyebrow">ORGANISATION DU RÉSEAU</span>
            <h2>Quatre espaces dédiés pour une continuité optimale des soins</h2>
            <p>
              Chaque acteur de la chaîne de santé dispose d’un portail professionnel sécurisé,
              avec des accès définis selon les rôles et les autorisations de soins.
            </p>
          </div>

          <div className="classic-grid-four">
            <article className="classic-feature-card">
              <div className="card-header-icon blue">
                <UserRound size={22} />
              </div>
              <h3>Espace Patient</h3>
              <p>
                Dossier médical unique, prise de rendez-vous en ligne, ordonnances
                téléchargeables en PDF et gestion autonome de vos consentements.
              </p>
              <ul className="classic-card-points">
                <li><CheckCircle2 size={14} /> Identifiant BTCsanté+ et QR code personnel</li>
                <li><CheckCircle2 size={14} /> Historique chronologique de vos soins</li>
                <li><CheckCircle2 size={14} /> Accès gratuit depuis tout navigateur</li>
              </ul>
            </article>

            <article className="classic-feature-card">
              <div className="card-header-icon navy">
                <Stethoscope size={22} />
              </div>
              <h3>Espace Médecin</h3>
              <p>
                Cabinet numérique sécurisé : consultation du dossier sous accord du patient,
                saisie clinique, détection des interactions médicamenteuses et télétransmission.
              </p>
              <ul className="classic-card-points">
                <li><CheckCircle2 size={14} /> Comptes validés par l’administration</li>
                <li><CheckCircle2 size={14} /> Émission d’ordonnances téléchargeables</li>
                <li><CheckCircle2 size={14} /> Numéro professionnel renseigné au dossier</li>
              </ul>
            </article>

            <article className="classic-feature-card">
              <div className="card-header-icon slate">
                <Hospital size={22} />
              </div>
              <h3>Espace Établissement</h3>
              <p>
                Gestion hospitalière intégrée : coordination des équipes de soins, suivi en temps
                réel de l’occupation des lits, pharmacie hospitalière et réserves de sang.
              </p>
              <ul className="classic-card-points">
                <li><CheckCircle2 size={14} /> Supervision des admissions et des lits</li>
                <li><CheckCircle2 size={14} /> Stocks pharmaceutiques et seuils d’alerte</li>
                <li><CheckCircle2 size={14} /> Traçabilité des règlements et reçus</li>
              </ul>
            </article>

            <article className="classic-feature-card">
              <div className="card-header-icon gold">
                <Building2 size={22} />
              </div>
              <h3>Administration BTCsanté+</h3>
              <p>
                Gestion de la plateforme : examen des demandes d’accès, suivi des activités
                et consultation du journal d’audit.
              </p>
              <ul className="classic-card-points">
                <li><CheckCircle2 size={14} /> Contrôle rigoureux des habilitations</li>
                <li><CheckCircle2 size={14} /> Journal d’audit des actions</li>
                <li><CheckCircle2 size={14} /> Cadre juridique à faire valider</li>
              </ul>
            </article>
          </div>
        </section>

        {/* ACTUALITÉS & CONSEILS */}
        <section className="classic-section classic-bg-soft" id="actualites">
          <div className="classic-section-head">
            <span className="section-eyebrow">COMMUNIQUÉS & SANTÉ PUBLIQUE</span>
            <h2>Actualités médicales et recommandations sanitaires</h2>
            <p>
              Retrouvez des informations et des conseils de santé publiés par BTCsanté+.
            </p>
          </div>

          <div className="classic-news-grid">
            {featuredArticles.map((article) => (
              <article className="classic-news-card" key={article.id}>
                <div className="classic-news-meta">
                  <span className={`classic-tag tag-${article.categoryBadge}`}>
                    {article.category.toUpperCase()}
                  </span>
                  <span className="news-time">
                    <CalendarDays size={13} /> {article.date}
                  </span>
                </div>
                <h3>{article.title}</h3>
                <p>{article.excerpt}</p>
                <div className="classic-news-footer">
                  <span className="news-read-time">
                    <Clock3 size={13} /> {article.readTime}
                  </span>
                  <Link href="/actualites" className="classic-link">
                    Lire l’article <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            ))}
          </div>

          <div className="classic-center-action">
            <Link href="/actualites" className="btn btn-outline btn-classic">
              <Newspaper size={16} /> Accéder à tous les communiqués et conseils de santé <ArrowRight size={15} />
            </Link>
          </div>
        </section>

        {/* CADRE LÉGAL & CONFIDENTIALITÉ PAR CONCEPTION */}
        <section className="classic-section" id="securite">
          <div className="classic-trust-banner">
            <div className="trust-banner-content">
              <span className="section-eyebrow white">PROTECTION DES DONNÉES & CADRE JURIDIQUE</span>
              <h2>La protection de vos données médicales</h2>
              <p>
                BTCsanté+ intègre des mesures de protection, notamment des autorisations de soins
                et le chiffrement des fichiers médicaux. La conformité juridique, les formalités
                applicables et les mesures de sécurité restent à faire valider avant le traitement
                de données de santé réelles.
              </p>
              <div className="trust-banner-actions">
                <Link href="/confidentialite" className="btn btn-white btn-classic">
                  <FileText size={16} /> Consulter le cadre légal et vos droits
                </Link>
              </div>
            </div>

            <div className="trust-banner-guarantees">
              <div className="guarantee-box">
                <ShieldCheck size={20} />
                <div>
                  <strong>Consentement révocable</strong>
                  <span>Vous autorisez et révoquez l’accès d’un praticien à tout instant.</span>
                </div>
              </div>
              <div className="guarantee-box">
                <LockKeyhole size={20} />
                <div>
                  <strong>Chiffrement fort AES-256</strong>
                  <span>Les fichiers médicaux enregistrés sont chiffrés en base de données.</span>
                </div>
              </div>
              <div className="guarantee-box">
                <CheckCircle2 size={20} />
                <div>
                  <strong>Journal d’audit</strong>
                  <span>Des actions et accès sont enregistrés dans un journal d’audit.</span>
                </div>
              </div>
              <div className="guarantee-box">
                <HeartPulse size={20} />
                <div>
                  <strong>Export de données</strong>
                  <span>Des fonctions d’export sont disponibles depuis votre espace.</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* INSCRIPTION PATIENT EN 3 ÉTAPES */}
        <section className="classic-section classic-bg-soft" id="inscription">
          <div className="classic-section-head">
            <span className="section-eyebrow">OUVERTURE DE COMPTE</span>
            <h2>Créez votre dossier patient en trois étapes simples</h2>
            <p>
              Lorsque les inscriptions sont ouvertes, renseignez vos coordonnées pour obtenir
              un identifiant interne BTCsanté+, distinct du NPI national officiel.
            </p>
          </div>

          <div className="classic-steps-grid">
            <div className="classic-step-box">
              <span className="step-numeral">I</span>
              <h3>Identification civile</h3>
              <p>
                Renseignez votre nom, prénoms, numéro de téléphone, adresse e-mail, ville et
                groupe sanguin (facultatif).
              </p>
            </div>
            <div className="classic-step-box">
              <span className="step-numeral">II</span>
              <h3>Sécurisation du compte</h3>
              <p>
                Définissez un mot de passe personnel robuste (≥12 caractères) et prenez
                connaissance de la politique de confidentialité.
              </p>
            </div>
            <div className="classic-step-box">
              <span className="step-numeral">III</span>
              <h3>Délivrance de l’Identifiant</h3>
              <p>
                Votre identifiant interne BTCsanté+ et votre QR code sont émis à l’inscription. Votre
                tableau de bord personnel est opérationnel.
              </p>
            </div>
          </div>

          <div className="classic-center-action">
            <div className="classic-action-group">
              <button
                className="btn btn-primary btn-classic-lg"
                onClick={() => onAuthOpen("register")}
              >
                Créer mon compte patient <ArrowRight size={16} />
              </button>
              <button
                className="btn btn-outline btn-classic-lg"
                onClick={() => onAuthOpen("login")}
              >
                J’ai déjà un compte
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* PIED DE PAGE */}
      <footer className="classic-footer">
        <div className="classic-footer-inner">
          <div className="footer-col brand-col">
            <div className="footer-logo">
              <span className="brand-mark classic-mark sm logo-image-mark">
                <Image src="/images/btcsante-plus-mark.svg" alt="" width={28} height={28} />
              </span>
              <strong>BTCsanté<span>+</span> BÉNIN</strong>
            </div>
            <p className="footer-desc">
              Plateforme de coordination des soins et de gestion de dossiers médicaux au Bénin.
            </p>
            <div className="footer-national-tag">
              <span>BTCsanté+ BÉNIN</span>
            </div>
          </div>

          <div className="footer-col">
            <h4>Espace Patients</h4>
            <ul>
              <li><Link href="/inscription">Créer un compte patient</Link></li>
              <li><Link href="/connexion">Connexion à mon espace</Link></li>
              <li><Link href="/actualites">Actualités & Conseils de santé</Link></li>
              <li><Link href="/contact">Nous contacter</Link></li>
              <li><Link href="/mot-de-passe-oublie">Récupération d’accès</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Cadre réglementaire</h4>
            <ul>
              <li><Link href="/confidentialite">Protection des données (Loi 2017-20)</Link></li>
              <li><a href="https://apdp.bj" target="_blank" rel="noreferrer">Autorité de Protection (APDP)</a></li>
              <li><Link href="/confidentialite#droits">Exercice de vos droits</Link></li>
              <li><Link href="/confidentialite#securite">Chiffrement et audits</Link></li>
            </ul>
          </div>

          <div className="footer-col emergency-col">
            <h4>Services d’urgence</h4>
            <div className="footer-emergency-boxes">
              <a href="tel:112" className="emergency-pill samu">
                <strong>112</strong>
                <span>SAMU (Urgences médicales)</span>
              </a>
              <a href="tel:118" className="emergency-pill pompiers">
                <strong>118</strong>
                <span>Sapeurs-Pompiers</span>
              </a>
              <a href="tel:117" className="emergency-pill police">
                <strong>117</strong>
                <span>Police Républicaine</span>
              </a>
            </div>
          </div>
        </div>

        <div className="classic-footer-bottom">
          <div className="footer-bottom-inner">
            <p>© {new Date().getFullYear()} BTCsanté+ Bénin. Tous droits réservés.</p>
            <div className="footer-bottom-links">
              <Link href="/confidentialite">Mentions légales</Link>
              <span>·</span>
              <Link href="/confidentialite">Politique de confidentialité</Link>
              <span>·</span>
              <Link href="/contact">Nous contacter</Link>
            </div>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authOpen}
        initialStage={authStage}
        onClose={onAuthClose}
        onAuthenticated={onAuthenticated}
        toast={toast}
      />
    </div>
  );
}
