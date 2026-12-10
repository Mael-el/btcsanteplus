"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, Check, ClipboardList, FileHeart, HeartPulse, Hospital, LockKeyhole, MapPin, Menu, ShieldCheck, Stethoscope, UserRound, UsersRound, X } from "lucide-react";
import { AuthModal } from "@/components/auth-modal";
import { InstallAppButton } from "@/components/pwa";
import { PushNotificationControls } from "@/components/push-notifications";
import styles from "./welcome-screen.module.css";

const storyChapters = [
  { number: "01", label: "MON ESPACE", title: "Tout commence avec vous.", text: "Créez votre espace personnel et retrouvez les informations importantes de votre parcours de santé.", icon: UserRound },
  { number: "02", label: "MES RENDEZ-VOUS", title: "Vos soins prennent forme.", text: "Consultez vos rendez-vous et vos documents disponibles pour garder vos repères, où que vous soyez.", icon: CalendarDays },
  { number: "03", label: "MES CHOIX", title: "Vous gardez la main.", text: "Retrouvez vos autorisations dans votre espace et choisissez les accès que vous souhaitez accorder.", icon: ShieldCheck },
] as const;

function ScrollStory({ onRegister }: { onRegister: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const [chapter, setChapter] = useState(0);
  useEffect(() => {
    const root = ref.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sections = Array.from(root.querySelectorAll<HTMLElement>("[data-chapter]"));
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = root.getBoundingClientRect();
      const viewport = window.innerHeight;
      if (rect.bottom < 0 || rect.top > viewport) return;
      const progress = Math.max(0, Math.min(1, (viewport - rect.top) / (viewport + rect.height)));
      root.style.setProperty("--story-progress", progress.toFixed(3));
      const focus = viewport * .5;
      let nearest = 0;
      let distance = Infinity;
      sections.forEach((section, index) => {
        const bounds = section.getBoundingClientRect();
        const delta = Math.abs(bounds.top + bounds.height / 2 - focus);
        if (delta < distance) { distance = delta; nearest = index; }
      });
      setChapter((current) => current === nearest ? current : nearest);
    };
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (frame) window.cancelAnimationFrame(frame); };
  }, []);

  const active = storyChapters[chapter];
  const Icon = active.icon;
  return <section className={styles.scrollStory} ref={ref} aria-labelledby="parcours-title">
    <div className={styles.storyIntro}><span className={styles.sectionLabel}>VOTRE SANTÉ, À CHAQUE ÉTAPE</span><h2 id="parcours-title">Un parcours qui avance <em>avec vous.</em></h2><p>Faites défiler pour découvrir votre espace patient.</p><span className={styles.storyScroll}><ArrowDown size={17} /> DÉFILER</span></div>
    <div className={styles.storyLayout}>
      <div className={styles.storySticky} aria-hidden="true">
        <div className={styles.storyImageWrap}><Image src="/images/parcours-sante.jpg" alt="" fill sizes="(max-width: 800px) 100vw, 50vw" className={styles.storyImage} /><div className={styles.storyGradient} /><span className={styles.storyImageLabel}>Illustration générée par IA</span><div className={styles.storyImageTitle}>La santé,<br /><em>en mouvement.</em></div></div>
        <div className={styles.storyOverlay} key={chapter}><span className={styles.storyOverlayIcon}><Icon size={22} /></span><div><small>{active.label}</small><strong>{active.title}</strong></div><ArrowUpRight size={17} /></div>
        <div className={styles.storyPagination}><span>{active.number}</span><div>{storyChapters.map((item, index) => <i key={item.number} className={index === chapter ? styles.storyDotActive : ""} />)}</div><span>03</span></div>
      </div>
      <div className={styles.storyChapters}>{storyChapters.map((item, index) => { const ChapterIcon = item.icon; return <article className={`${styles.storyChapter} ${chapter === index ? styles.storyChapterActive : ""}`} data-chapter key={item.number}><div className={styles.storyChapterNumber}><span>{item.number}</span><span><ChapterIcon size={22} /></span></div><span className={styles.sectionLabel}>{item.label}</span><h3>{item.title}</h3><p>{item.text}</p>{index === 2 && <button type="button" className={styles.primaryButton} onClick={onRegister}>Créer mon compte <ArrowUpRight size={17} /></button>}</article>; })}</div>
    </div>
  </section>;
}

export function WelcomeScreen({ authOpen, authStage = "login", onAuthClose, onAuthOpen, onAuthenticated, toast }: {
  authOpen: boolean;
  authStage?: "login" | "register" | "access";
  onAuthClose: () => void;
  onAuthOpen: (stage?: "login" | "register" | "access") => void;
  onAuthenticated: () => Promise<void>;
  toast: (message: string, type?: "success" | "error") => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Les éléments restent visibles sans JS, avec animations réduites ou sans IntersectionObserver.
    if (!pageRef.current || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const targets = pageRef.current.querySelectorAll<HTMLElement>(`[data-reveal]`);
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add(styles.inView);
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12, rootMargin: "0px 0px -30px 0px" });
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return <div className={styles.page} ref={pageRef}>
    <div className={styles.topbar}><div className={styles.topbarInner}><span><span className={styles.flag}><i /><i /><i /></span> PENSÉ POUR LE BÉNIN</span><span>Une santé mieux connectée, ensemble <HeartPulse size={14} /></span></div></div>
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link href="/" className={styles.brand} aria-label="BTCsanté+ — accueil"><Image src="/images/btcsante-plus-mark.svg" alt="" width={42} height={42} /><span>BTCsanté<b>+</b><small>LA SANTÉ CONNECTÉE</small></span></Link>
        <nav className={styles.nav} aria-label="Navigation principale"><a href="#piliers">La plateforme</a><a href="#fonctionnement">Comment ça marche</a><Link href="/annuaire">Annuaire santé</Link><a href="#securite">Confidentialité</a><Link href="/abonnement">Tarifs</Link></nav>
        <button type="button" className={styles.headerButton} onClick={() => onAuthOpen("login")}>Se connecter <ArrowUpRight size={16} /></button>
        <button type="button" className={styles.menuButton} onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={menuOpen} aria-controls="accueil-menu">{menuOpen ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
      {menuOpen && <nav id="accueil-menu" className={styles.mobileNav} aria-label="Navigation mobile"><a href="#piliers" onClick={closeMenu}>La plateforme</a><a href="#fonctionnement" onClick={closeMenu}>Comment ça marche</a><Link href="/annuaire" onClick={closeMenu}>Annuaire santé</Link><a href="#securite" onClick={closeMenu}>Confidentialité</a><Link href="/abonnement" onClick={closeMenu}>Tarifs</Link><Link href="/contact" onClick={closeMenu}>Contact</Link><button type="button" onClick={() => { closeMenu(); onAuthOpen("login"); }}>Se connecter <ArrowRight size={16} /></button></nav>}
    </header>

    <main>
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <span className={styles.eyebrow}><span /> LA SANTÉ, PLUS PROCHE DE VOUS</span>
            <h1>Votre santé mérite <em>un meilleur lien.</em></h1>
            <p>Patients, professionnels et établissements : retrouvez les outils pour mieux organiser les soins, dans un espace pensé pour le Bénin.</p>
            <div className={styles.heroActions}><button type="button" className={styles.primaryButton} onClick={() => onAuthOpen("register")}>Créer mon compte patient <ArrowUpRight size={18} /></button><a className={styles.textLink} href="#piliers">Découvrir la plateforme <ArrowDown size={17} /></a></div>
            <div className={styles.heroFoot}><span><Check size={15} /> Compte patient gratuit</span><span><Check size={15} /> Accessible sur mobile</span></div>
          </div>
          <div className={styles.heroVisual}>
            <Image src="/images/accueil-soins.jpg" alt="Illustration d’une professionnelle de santé et d’une patiente échangeant autour d’une tablette" fill priority sizes="(max-width: 800px) 100vw, 50vw" className={styles.heroImage} />
            <span className={styles.imageLabel}>Illustration générée par IA</span>
            <div className={styles.heroEmblem} aria-hidden="true"><span className={styles.emblemRing} /><span className={styles.emblemInner}><HeartPulse size={27} strokeWidth={1.7} /></span></div>
            <div className={styles.visualNote}><span className={styles.visualIcon}><HeartPulse size={20} /></span><div><strong>Votre parcours, à portée de main</strong><small>Pour vous accompagner au quotidien.</small></div><span className={styles.noteSparkle} aria-hidden="true">✳</span></div>
          </div>
        </div>
        <div className={styles.heroBottom}><span>UNE PLATEFORME, PLUSIEURS PARCOURS</span><a href="#piliers">Explorer <ArrowDown size={15} /></a></div>
        <div className={styles.ticker} aria-hidden="true"><div className={styles.tickerTrack}>{[0, 1].map((copy) => <div className={styles.tickerGroup} key={copy}><span>PRENDRE SOIN</span><i>✳</i><span>RESTER CONNECTÉ</span><i>✳</i><span>AVANCER ENSEMBLE</span><i>✳</i><span>VOTRE SANTÉ COMPTE</span><i>✳</i></div>)}</div></div>
      </section>

      <section className={styles.section} id="piliers">
        <div className={styles.sectionTop} data-reveal><div><span className={styles.sectionLabel}>01 / DÉCOUVRIR BTCsanté+</span><h2>La santé se vit ensemble.<br /><em>Elle s’organise aussi ensemble.</em></h2></div><p>Des outils adaptés à chaque acteur, pour retrouver l’essentiel et faciliter le parcours de soins.</p></div>
        <div className={styles.serviceGrid}>
          <article data-reveal className={`${styles.serviceCard} ${styles.patientCard}`}><div className={styles.cardTop}><span className={styles.cardIcon}><UserRound size={23} /></span><span>01 / PATIENTS</span></div><h3>Votre santé,<br />à votre rythme.</h3><p>Consultez votre dossier, retrouvez vos documents et gérez vos rendez-vous depuis votre espace personnel.</p><button type="button" onClick={() => onAuthOpen("register")} className={styles.cardLink}>Créer mon compte <ArrowUpRight size={17} /></button></article>
          <article data-reveal className={styles.serviceCard}><div className={styles.cardTop}><span className={styles.cardIcon}><Stethoscope size={23} /></span><span>02 / PROFESSIONNELS</span></div><h3>Au service de<br />votre pratique.</h3><p>Un espace pour organiser votre activité et accéder aux informations autorisées dans votre établissement.</p><button type="button" onClick={() => onAuthOpen("access")} className={styles.cardLink}>Demander un accès <ArrowUpRight size={17} /></button></article>
          <article data-reveal className={styles.serviceCard}><div className={styles.cardTop}><span className={styles.cardIcon}><Hospital size={23} /></span><span>03 / ÉTABLISSEMENTS</span></div><h3>Mieux coordonner<br />vos équipes.</h3><p>Des outils pour accompagner la gestion de l’établissement et les parcours de prise en charge.</p><button type="button" onClick={() => onAuthOpen("access")} className={styles.cardLink}>Rejoindre la plateforme <ArrowUpRight size={17} /></button></article>
        </div>
      </section>

      <ScrollStory onRegister={() => onAuthOpen("register")} />

      <section className={styles.pathSection} id="fonctionnement"><div className={styles.pathInner}><div className={styles.pathHeading} data-reveal><span className={styles.sectionLabel}>02 / UN PARCOURS SIMPLE</span><h2>De l’inscription<br />à votre prochain rendez-vous.</h2><p>Quelques étapes pour prendre en main votre espace et vos informations de santé.</p><button type="button" className={styles.darkButton} onClick={() => onAuthOpen("register")}>Commencer <ArrowUpRight size={17} /></button></div><div className={styles.stepList}><div className={styles.step} data-reveal><span>01</span><div><h3>Créez votre compte</h3><p>Inscrivez-vous gratuitement et accédez à votre espace personnel.</p></div><UserRound size={22} /></div><div className={styles.step} data-reveal><span>02</span><div><h3>Retrouvez vos informations</h3><p>Consultez vos rendez-vous, comptes rendus et documents disponibles.</p></div><FileHeart size={22} /></div><div className={styles.step} data-reveal><span>03</span><div><h3>Gérez vos autorisations</h3><p>Choisissez les accès à accorder et retrouvez-les dans votre espace de confidentialité.</p></div><ShieldCheck size={22} /></div></div></div></section>

      <section className={styles.section} id="securite"><div className={styles.security}><div className={styles.securityCopy} data-reveal><span className={styles.lightLabel}>03 / VOS DONNÉES, VOS DROITS</span><h2>La confiance commence par le respect de votre vie privée.</h2><p>Vos informations de santé sont personnelles. BTCsanté+ prévoit des autorisations et des accès adaptés aux rôles, que vous pouvez consulter et gérer depuis votre espace.</p><Link href="/confidentialite" className={styles.whiteLink}>Comprendre vos droits <ArrowUpRight size={17} /></Link></div><div className={styles.securityList} data-reveal><div><span><LockKeyhole size={21} /></span><div><strong>Des accès encadrés</strong><p>Le NPI identifie un patient, il ne donne pas à lui seul accès à son dossier.</p></div></div><div><span><ShieldCheck size={21} /></span><div><strong>Des choix révocables</strong><p>Consultez vos autorisations et retirez celles que vous ne souhaitez plus maintenir.</p></div></div><div><span><ClipboardList size={21} /></span><div><strong>Une démarche responsable</strong><p>La sécurité et le cadre juridique doivent faire l’objet de vérifications continues.</p></div></div></div></div></section>

      <section className={styles.directorySection}><div className={styles.directoryInner} data-reveal><div className={styles.directoryIcon}><MapPin size={29} /></div><div><span className={styles.sectionLabel}>TROUVER UN ÉTABLISSEMENT</span><h2>La santé près de chez vous.</h2><p>Explorez l’annuaire public des structures de santé et pharmacies. Les informations peuvent être incomplètes : vérifiez-les avant de vous déplacer.</p></div><Link href="/annuaire" className={styles.darkButton}>Explorer l’annuaire <ArrowUpRight size={17} /></Link></div></section>

      <section className={styles.section} id="inscription"><div className={styles.finalPanel} data-reveal><div><span className={styles.sectionLabel}>PRENDRE SOIN, ENSEMBLE</span><h2>Un premier pas vers une santé mieux connectée.</h2><p>Créez votre espace patient ou découvrez les accès destinés aux professionnels de santé.</p></div><div className={styles.finalActions}><button type="button" className={styles.primaryButton} onClick={() => onAuthOpen("register")}>Créer mon compte <ArrowUpRight size={17} /></button><button type="button" className={styles.outlineButton} onClick={() => onAuthOpen("access")}>Je suis professionnel <ArrowUpRight size={17} /></button></div></div><div className={styles.utilities}><InstallAppButton /><PushNotificationControls /></div></section>
    </main>
    <footer className={styles.footer}><div className={styles.footerInner}><div className={styles.footerBrand}><Link href="/" className={styles.brand}><Image src="/images/btcsante-plus-mark.svg" alt="" width={40} height={40} /><span>BTCsanté<b>+</b><small>LA SANTÉ CONNECTÉE</small></span></Link><p>Des outils numériques pour rapprocher les patients et les acteurs de santé au Bénin.</p></div><div><h3>Explorer</h3><Link href="/annuaire">Annuaire santé</Link><Link href="/abonnement">Abonnements</Link><Link href="/actualites">Actualités</Link><Link href="/contact">Contact</Link></div><div><h3>Votre espace</h3><Link href="/inscription">Créer un compte</Link><Link href="/connexion">Se connecter</Link><Link href="/mot-de-passe-oublie">Mot de passe oublié</Link><Link href="/confidentialite">Confidentialité et droits</Link></div><div className={styles.footerNote}><span><UsersRound size={20} /></span><h3>Une question ?</h3><p>Notre équipe est à votre écoute.</p><Link href="/contact">Nous contacter <ArrowUpRight size={15} /></Link></div></div><div className={styles.footerBottom}><span>© {new Date().getFullYear()} BTCsanté+ Bénin</span><span>Ensemble, pour une santé mieux connectée.</span><Link href="/confidentialite">Politique de confidentialité</Link></div></footer>
    <AuthModal open={authOpen} initialStage={authStage} onClose={onAuthClose} onAuthenticated={onAuthenticated} toast={toast} />
  </div>;
}
