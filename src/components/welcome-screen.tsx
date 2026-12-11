"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  Compass,
  Droplets,
  FileHeart,
  FlaskConical,
  HeartPulse,
  Hospital,
  LockKeyhole,
  MapPin,
  Menu,
  Pill,
  QrCode,
  Quote,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { AuthModal } from "@/components/auth-modal";
import { InstallAppButton } from "@/components/pwa";
import { PushNotificationControls } from "@/components/push-notifications";
import styles from "./welcome-screen.module.css";

const storyChapters = [
  {
    number: "01",
    label: "MON ESPACE",
    title: "Tout commence avec vous.",
    text: "Créez votre espace personnel et retrouvez les informations importantes de votre parcours de santé.",
    icon: UserRound,
  },
  {
    number: "02",
    label: "MES RENDEZ-VOUS",
    title: "Vos soins prennent forme.",
    text: "Consultez vos rendez-vous et vos documents disponibles pour garder vos repères, où que vous soyez.",
    icon: CalendarDays,
  },
  {
    number: "03",
    label: "MES CHOIX",
    title: "Vous gardez la main.",
    text: "Retrouvez vos autorisations dans votre espace et choisissez les accès que vous souhaitez accorder.",
    icon: ShieldCheck,
  },
] as const;

const processSteps = [
  {
    number: "01",
    label: "INSCRIPTION & NPI",
    title: "Créez votre compte et votre carte NPI",
    summary: "En moins de deux minutes, obtenez votre identifiant santé BTCsanté+ et son QR code sécurisé pour faciliter votre accueil en établissement.",
    highlights: ["Inscription patient gratuite", "QR code d’identification immédiat", "Accessible sur smartphone et ordinateur"],
    icon: UserRound,
  },
  {
    number: "02",
    label: "RENDEZ-VOUS & ORIENTATION",
    title: "Trouvez un centre et réservez en ligne",
    summary: "Repérez les établissements et pharmacies proches de vous, évaluez vos symptômes avec l’assistant et réservez votre consultation.",
    highlights: ["Tri par proximité GPS locale", "Orientation clinique indicative", "Confirmation et rappels en temps réel"],
    icon: MapPin,
  },
  {
    number: "03",
    label: "CONSULTATION & DOSSIER",
    title: "Centralisez ordonnances, bilans et documents",
    summary: "À l’issue de la consultation, votre compte rendu, vos constantes et votre ordonnance numérique rejoignent votre dossier chiffré.",
    highlights: ["Ordonnances téléchargeables en PDF", "Ajout de vos documents et auto-suivi", "Vérification des interactions médicamenteuses"],
    icon: FileHeart,
  },
  {
    number: "04",
    label: "CONFIDENTIALITÉ ACTIVE",
    title: "Contrôlez chaque accès à votre dossier",
    summary: "Accordez un accès temporaire, ajustez les permissions de lecture ou modification, et révoquez n’importe quelle autorisation en un clic.",
    highlights: ["Consentement explicite et limité dans le temps", "Journal d’audit complet de chaque accès", "Export portable de votre dossier à tout moment"],
    icon: ShieldCheck,
  },
] as const;

const ecosystemNodes = [
  {
    id: "patient",
    tag: "CENTRE DU PARCOURS",
    title: "Patient souverain",
    subtitle: "Votre dossier, vos clés",
    summary: "Consultez vos antécédents, constantes et ordonnances. Chaque accès d’un tiers requiert votre consentement explicite et révocable.",
    chips: ["Carte QR NPI", "Consentement 1-clic", "Alertes & Rappels"],
    icon: UserRound,
  },
  {
    id: "doctor",
    tag: "PRATIQUE CLINIQUE",
    title: "Médecin & Soignant",
    subtitle: "Vision clinique complète",
    summary: "Rédigez des consultations structurées, contrôlez automatiquement les interactions médicamenteuses et suivez l’évolution des constantes.",
    chips: ["Ordonnances PDF", "Alertes interactions", "Agenda temps réel"],
    icon: Stethoscope,
  },
  {
    id: "hospital",
    tag: "GESTION HOSPITALIÈRE",
    title: "Hôpital & Clinique",
    subtitle: "Coordination & stocks",
    summary: "Pilotez l’accueil par NPI, suivez les unités et lits disponibles, surveillez les réserves de sang et réduisez l’attente aux urgences.",
    chips: ["Banque de sang", "Flux urgences", "Audit complet"],
    icon: Building2,
  },
  {
    id: "pharmacy",
    tag: "CONTINUITÉ DE SOINS",
    title: "Pharmacie & Labo",
    subtitle: "Délivrance & résultats",
    summary: "Réceptionnez les résultats biologiques dans le dossier patient et facilitez le retrait sécurisé des traitements prescrits.",
    chips: ["Résultats chiffrés", "Annuaire géolocalisé", "Traçabilité"],
    icon: FlaskConical,
  },
] as const;

const fieldVoices = [
  {
    city: "Cotonou · Akpakpa",
    role: "Patiente · Suivi maternité & bilan",
    quote: "Je n’ai plus à chercher mes anciens carnets avant chaque consultation : mes ordonnances et mon QR NPI sont prêts sur mon téléphone.",
    badge: "Dossier portable",
  },
  {
    city: "Abomey-Calavi · Calavi Centre",
    role: "Médecin généraliste",
    quote: "La vérification immédiate des allergies et des interactions médicamenteuses sécurise chaque prescription, même lors des gardes chargées.",
    badge: "Décision clinique",
  },
  {
    city: "Parakou · Borgou",
    role: "Coordination clinique",
    quote: "Avoir la visibilité sur les unités, les réserves de sang et les demandes d’accès consenties fluidifie toute la chaîne d’accueil.",
    badge: "Pilotage d’équipe",
  },
] as const;

const androidCubes = [
  { label: "Dossier", sub: "Historique & soins", tag: "01", href: "#piliers", tone: "dark", icon: FileHeart },
  { label: "QR NPI", sub: "Carte santé", tag: "02", href: "#fonctionnalites", tone: "light", icon: QrCode },
  { label: "Rendez-vous", sub: "Prise rapide", tag: "03", href: "#fonctionnement", tone: "light", icon: CalendarDays },
  { label: "Ordonnances", sub: "PDF & alertes", tag: "04", href: "#fonctionnalites", tone: "dark", icon: Pill },
  { label: "Urgences", sub: "Sang & secours", tag: "05", href: "#ecosysteme", tone: "light", icon: Droplets },
  { label: "Annuaire GPS", sub: "Centres proches", tag: "06", href: "/annuaire", tone: "dark", icon: MapPin },
] as const;

const spacePreviews = [
  {
    id: "patient",
    label: "Espace Patient",
    tag: "01 · DOSSIER & QR NPI",
    title: "Votre santé centralisée en un coup d’œil",
    description: "Retrouvez vos rendez-vous à venir, vos ordonnances actives, vos documents médicaux et votre carte QR NPI prête à être scannée.",
    image: "/images/espaces/espace-patient-ui.png",
    alt: "Aperçu de l’interface Espace Patient BTCsanté+",
    icon: UserRound,
  },
  {
    id: "doctor",
    label: "Espace Médecin",
    tag: "02 · PRATIQUE CLINIQUE",
    title: "Consultations, agenda et prescriptions numériques",
    description: "Suivez vos patients autorisés, consultez l’agenda du jour et signez vos ordonnances avec vérification des interactions.",
    image: "/images/espaces/espace-medecin-ui.png",
    alt: "Aperçu de l’interface Espace Médecin BTCsanté+",
    icon: Stethoscope,
  },
  {
    id: "hospital",
    label: "Espace Hôpital",
    tag: "03 · ÉTABLISSEMENT",
    title: "Lits, banque de sang, pharmacie et équipes",
    description: "Pilotez l’occupation des services, les réserves de sang par groupe, l’état des stocks de pharmacie et la coordination médicale.",
    image: "/images/espaces/espace-hopital-ui.png",
    alt: "Aperçu de l’interface Espace Hôpital BTCsanté+",
    icon: Hospital,
  },
  {
    id: "mobile",
    label: "Android Mobile",
    tag: "04 · FORMAT TACTILE 3D",
    title: "Blocs carrés cubiques optimisés pour smartphone",
    description: "Naviguez au pouce avec des tuiles 3D tactiles, votre suivi cardiaque en direct et le dock mobile instantané.",
    image: "/images/espaces/espace-mobile-android-ui.png",
    alt: "Aperçu de l’interface Mobile Android BTCsanté+",
    icon: Smartphone,
  },
] as const;

const faqItems = [
  {
    question: "L’inscription sur BTCsanté+ est-elle gratuite pour les patients ?",
    answer: "Oui. La création d’un compte patient, l’accès au dossier médical, aux ordonnances, à la prise de rendez-vous et à l’annuaire santé sont entièrement gratuits pour les patients.",
  },
  {
    question: "Qui peut consulter mon dossier médical ?",
    answer: "Vous seul(e) par défaut. Un médecin ou un établissement ne peut consulter votre dossier que si vous lui accordez un consentement explicite et actif, que vous pouvez révoquer à tout moment.",
  },
  {
    question: "Comment fonctionne l’identifiant NPI et le QR code ?",
    answer: "Chaque patient reçoit un identifiant interne BTCsanté+ et un QR code pour accélérer l’identification à l’accueil. Ce code seul n’ouvre jamais votre dossier médical sans votre autorisation.",
  },
  {
    question: "La plateforme fonctionne-t-elle bien sur téléphone mobile ?",
    answer: "Oui. BTCsanté+ est conçue en priorité pour les écrans mobiles et peut même être installée sur votre écran d’accueil comme une application (PWA), avec notifications push activables.",
  },
] as const;

function AnimatedStat({ target, suffix = "", label, sub }: { target: number; suffix?: string; label: string; sub: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(target);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      return;
    }
    let frame = 0;
    const animate = () => {
      const duration = 1100;
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setValue(Math.round(target * eased));
        if (t < 1) frame = window.requestAnimationFrame(tick);
      };
      frame = window.requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          animate();
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [target]);

  return (
    <div className={styles.statTile} ref={ref} data-reveal="zoom">
      <strong>{value}{suffix}</strong>
      <span>{label}</span>
      <small>{sub}</small>
    </div>
  );
}

function HeroConstellation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let width = 0;
    let height = 0;
    const pointer = { x: -9999, y: -9999 };

    const nodes = Array.from({ length: 38 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      vx: (((i % 5) - 2) || 1) * 0.00028,
      vy: (((i % 3) - 1) || -1) * 0.00025,
      r: i % 4 === 0 ? 2.9 : 1.8,
      gold: i % 5 === 0,
    }));

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      for (const n of nodes) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > 1) n.vx *= -1;
        if (n.y < 0 || n.y > 1) n.vy *= -1;
        n.x = Math.max(0, Math.min(1, n.x));
        n.y = Math.max(0, Math.min(1, n.y));
      }

      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        const ax = a.x * width;
        const ay = a.y * height;

        const mdx = ax - pointer.x;
        const mdy = ay - pointer.y;
        const mdist = Math.hypot(mdx, mdy);
        if (mdist < 140 && mdist > 0) {
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(pointer.x, pointer.y);
          ctx.strokeStyle = `rgba(242, 183, 5, ${((1 - mdist / 140) * 0.36).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          const bx = b.x * width;
          const by = b.y * height;
          const dist = Math.hypot(ax - bx, ay - by);
          if (dist < 145) {
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.strokeStyle = `rgba(74, 222, 128, ${((1 - dist / 145) * 0.22).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }

        ctx.beginPath();
        ctx.arc(ax, ay, a.r, 0, Math.PI * 2);
        ctx.fillStyle = a.gold ? "rgba(242, 183, 5, 0.72)" : "rgba(134, 239, 172, 0.65)";
        ctx.fill();
      }
      raf = window.requestAnimationFrame(draw);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    };
    const onPointerLeave = () => {
      pointer.x = -9999;
      pointer.y = -9999;
    };

    resize();
    raf = window.requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    const parent = canvas.parentElement;
    parent?.addEventListener("pointermove", onPointerMove, { passive: true });
    parent?.addEventListener("pointerleave", onPointerLeave);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      parent?.removeEventListener("pointermove", onPointerMove);
      parent?.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.heroCanvas} aria-hidden="true" />;
}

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
      root.style.setProperty("--story-sin", Math.sin(progress * Math.PI * 3.5).toFixed(3));
      root.style.setProperty("--story-cos", Math.cos(progress * Math.PI * 3.5).toFixed(3));
      const focus = viewport * 0.5;
      let nearest = 0;
      let distance = Infinity;
      sections.forEach((section, index) => {
        const bounds = section.getBoundingClientRect();
        const delta = Math.abs(bounds.top + bounds.height / 2 - focus);
        if (delta < distance) {
          distance = delta;
          nearest = index;
        }
      });
      setChapter((current) => (current === nearest ? current : nearest));
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const active = storyChapters[chapter];
  const Icon = active.icon;
  return (
    <section className={styles.scrollStory} ref={ref} aria-labelledby="parcours-title">
      <div className={styles.storyIntro}>
        <span className={styles.sectionLabel}>VOTRE SANTÉ, À CHAQUE ÉTAPE</span>
        <h2 id="parcours-title">
          Un parcours qui avance <em>avec vous.</em>
        </h2>
        <p>Faites défiler ou sélectionnez une étape pour découvrir votre espace patient.</p>
        <span className={styles.storyScroll}>
          <ArrowDown size={17} /> DÉFILER
        </span>
      </div>
      <div className={styles.storyLayout}>
        <div className={styles.storySticky} aria-hidden="true">
          <div className={styles.storyImageWrap}>
            <Image src="/images/parcours-sante.jpg" alt="" fill sizes="(max-width: 800px) 100vw, 50vw" className={styles.storyImage} />
            <div className={styles.storyHaloRing} />
            <div className={styles.storyGradient} />
            <div className={styles.storyBottom}>
              <div className={styles.storyImageTitle}>
                La santé,
                <br />
                <em>en mouvement.</em>
              </div>
              <div className={styles.storyOverlay} key={chapter}>
                <span className={styles.storyOverlayIcon}>
                  <Icon size={22} />
                </span>
                <div>
                  <small>{active.label}</small>
                  <strong>{active.title}</strong>
                </div>
                <ArrowUpRight size={17} />
              </div>
            </div>
          </div>
          <div className={styles.storyPagination}>
            <span>{active.number}</span>
            <div>
              {storyChapters.map((item, index) => (
                <i key={item.number} className={index === chapter ? styles.storyDotActive : ""} />
              ))}
            </div>
            <span>03</span>
          </div>
        </div>
        <div className={styles.storyChapters}>
          <div className={styles.storyMobileTabs} role="tablist" aria-label="Étapes du parcours">
            {storyChapters.map((item, index) => (
              <button
                type="button"
                role="tab"
                aria-selected={chapter === index}
                key={item.number}
                className={`${styles.storyMobileTab} ${chapter === index ? styles.storyMobileTabActive : ""}`}
                onClick={() => setChapter(index)}
              >
                <span>{item.number}</span> {item.label}
              </button>
            ))}
          </div>
          {storyChapters.map((item, index) => {
            const ChapterIcon = item.icon;
            return (
              <article
                className={`${styles.storyChapter} ${chapter === index ? styles.storyChapterActive : ""}`}
                data-chapter
                key={item.number}
              >
                <div className={styles.storyChapterNumber}>
                  <span>{item.number}</span>
                  <span>
                    <ChapterIcon size={22} />
                  </span>
                </div>
                <span className={styles.sectionLabel}>{item.label}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
                {index === 2 && (
                  <button type="button" className={styles.primaryButton} onClick={onRegister}>
                    Créer mon compte <ArrowUpRight size={17} />
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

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
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [autoCycle, setAutoCycle] = useState(true);
  const [activeNode, setActiveNode] = useState(0);
  const [activeSpace, setActiveSpace] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showMobileDock, setShowMobileDock] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoCycle || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % processSteps.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [autoCycle]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const onScroll = () => {
      setShowMobileDock(window.scrollY > 280);
      if (reduced.matches || frame || !pageRef.current) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        if (!pageRef.current) return;
        const shift = Math.min(80, window.scrollY * 0.12);
        pageRef.current.style.setProperty("--hero-parallax", `${shift.toFixed(1)}px`);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const root = pageRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let activeCard: HTMLElement | null = null;
    const selector = `.${styles.serviceCard}, .${styles.statTile}, .${styles.processShowcase}, .${styles.security}, .${styles.finalPanel}, .${styles.heroVisual}, .${styles.bentoCard}, .${styles.flowNode}, .${styles.trustCard}, .${styles.androidCube}`;

    const resetCard = (card: HTMLElement | null) => {
      if (!card) return;
      card.style.removeProperty("--rx");
      card.style.removeProperty("--ry");
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const card = (event.target as HTMLElement | null)?.closest<HTMLElement>(selector);
      if (activeCard && activeCard !== card) resetCard(activeCard);
      activeCard = card || null;
      if (!card) return;
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * 7;
      const ry = (px - 0.5) * 7;
      card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    };

    const onPointerLeave = () => {
      resetCard(activeCard);
      activeCard = null;
    };

    root.addEventListener("pointermove", onPointerMove, { passive: true });
    root.addEventListener("pointerleave", onPointerLeave);
    return () => {
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  useEffect(() => {
    // Les éléments restent visibles sans JS, avec animations réduites ou sans IntersectionObserver.
    if (!pageRef.current || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const targets = pageRef.current.querySelectorAll<HTMLElement>(`[data-reveal]`);
    const observer = new IntersectionObserver(
      (entries) => {
        let idx = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          if (!el.style.animationDelay && idx > 0) {
            el.style.animationDelay = `${Math.min(idx * 70, 280)}ms`;
          }
          idx += 1;
          el.classList.add(styles.inView);
          observer.unobserve(el);
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -24px 0px" }
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  const closeMenu = () => setMenuOpen(false);
  const currentStep = processSteps[activeStep];
  const StepIcon = currentStep.icon;

  return (
    <div className={styles.page} ref={pageRef}>
      <div className={styles.topbar}>
        <div className={styles.topbarInner}>
          <span>
            <span className={styles.flag}>
              <i />
              <i />
              <i />
            </span>{" "}
            PENSÉ POUR LE BÉNIN
          </span>
          <span>
            Une santé mieux connectée, ensemble <HeartPulse size={14} />
          </span>
        </div>
      </div>

      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" className={styles.brand} aria-label="BTCsanté+ — accueil">
            <Image src="/images/btcsante-plus-mark.svg" alt="" width={42} height={42} />
            <span>
              BTCsanté<b>+</b>
              <small>LA SANTÉ CONNECTÉE</small>
            </span>
          </Link>
          <nav className={styles.nav} aria-label="Navigation principale">
            <a href="#piliers">La plateforme</a>
            <a href="#fonctionnalites">Fonctionnalités</a>
            <a href="#fonctionnement">Parcours</a>
            <Link href="/annuaire">Annuaire santé</Link>
            <a href="#securite">Confidentialité</a>
            <a href="#faq">Questions</a>
            <Link href="/abonnement">Tarifs</Link>
          </nav>
          <button type="button" className={styles.headerButton} onClick={() => onAuthOpen("login")}>
            Se connecter <ArrowUpRight size={16} />
          </button>
          <button
            type="button"
            className={styles.menuButton}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={menuOpen}
            aria-controls="accueil-menu"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
        {menuOpen && (
          <nav id="accueil-menu" className={styles.mobileNav} aria-label="Navigation mobile">
            <a href="#piliers" onClick={closeMenu}>La plateforme</a>
            <a href="#fonctionnalites" onClick={closeMenu}>Fonctionnalités</a>
            <a href="#fonctionnement" onClick={closeMenu}>Comment ça marche</a>
            <Link href="/annuaire" onClick={closeMenu}>Annuaire santé</Link>
            <a href="#securite" onClick={closeMenu}>Confidentialité</a>
            <a href="#faq" onClick={closeMenu}>Questions fréquentes</a>
            <Link href="/abonnement" onClick={closeMenu}>Tarifs</Link>
            <Link href="/contact" onClick={closeMenu}>Contact</Link>
            <div className={styles.mobileNavActions}>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => {
                  closeMenu();
                  onAuthOpen("register");
                }}
              >
                Créer mon compte <ArrowUpRight size={16} />
              </button>
              <button
                type="button"
                className={styles.outlineButton}
                onClick={() => {
                  closeMenu();
                  onAuthOpen("login");
                }}
              >
                Se connecter <ArrowRight size={16} />
              </button>
            </div>
          </nav>
        )}
      </header>

      <main>
        <section className={styles.hero}>
          <HeroConstellation />
          <div className={styles.heroOrbit} aria-hidden="true" />
          <div className={styles.heroPlasmaA} aria-hidden="true" />
          <div className={styles.heroPlasmaB} aria-hidden="true" />
          <div className={styles.heroGlowOrbA} aria-hidden="true" />
          <div className={styles.heroGlowOrbB} aria-hidden="true" />
          <div className={styles.heroInner}>
            <div className={styles.heroCopy}>
              <span className={styles.eyebrow}>
                <Sparkles size={14} /> LA SANTÉ, PLUS PROCHE DE VOUS
              </span>
              <h1>
                Votre santé mérite <em>un meilleur lien.</em>
              </h1>
              <p>
                Patients, professionnels et établissements : retrouvez les outils pour mieux organiser les soins, dans un espace pensé pour le Bénin.
              </p>
              <div className={styles.heroActions}>
                <button type="button" className={styles.primaryButton} onClick={() => onAuthOpen("register")}>
                  Créer mon compte patient <ArrowUpRight size={18} />
                </button>
                <a className={styles.textLink} href="#piliers">
                  Découvrir la plateforme <ArrowDown size={17} />
                </a>
              </div>
              <div className={styles.heroFoot}>
                <span>
                  <Check size={15} /> Compte patient gratuit
                </span>
                <span>
                  <Smartphone size={15} /> Optimisé sur mobile
                </span>
                <span>
                  <ShieldCheck size={15} /> Consentement maîtrisé
                </span>
              </div>
            </div>
            <div className={styles.heroVisual}>
              <Image
                src="/images/accueil-soins.jpg"
                alt="Illustration d’une professionnelle de santé et d’une patiente échangeant autour d’une tablette"
                fill
                priority
                sizes="(max-width: 800px) 100vw, 50vw"
                className={styles.heroImage}
              />
              <div className={styles.visualNote}>
                <span className={styles.visualIcon}>
                  <HeartPulse size={20} />
                </span>
                <div>
                  <strong>Votre parcours, à portée de main</strong>
                  <small>Pour vous accompagner au quotidien.</small>
                </div>
                <svg className={styles.ecgWave} viewBox="0 0 96 28" aria-hidden="true">
                  <path d="M2 15h18l5-10 6 20 6-15 4 5h16l5-8 5 16 5-12 4 4h20" />
                </svg>
              </div>
              <div className={styles.visualBadge}>
                <span className={styles.liveDot} aria-hidden="true" />
                <Activity size={15} /> Dossier & NPI sécurisés
              </div>
            </div>
          </div>
          <div className={styles.heroBottom}>
            <span>UNE PLATEFORME, PLUSIEURS PARCOURS</span>
            <a href="#piliers">
              Explorer <ArrowDown size={15} />
            </a>
          </div>
          <div className={styles.ticker} aria-hidden="true">
            <div className={styles.tickerTrack}>
              {[0, 1].map((copy) => (
                <div className={styles.tickerGroup} key={copy}>
                  <span>PRENDRE SOIN</span>
                  <i>✳</i>
                  <span>RESTER CONNECTÉ</span>
                  <i>✳</i>
                  <span>AVANCER ENSEMBLE</span>
                  <i>✳</i>
                  <span>VOTRE SANTÉ COMPTE</span>
                  <i>✳</i>
                </div>
              ))}
            </div>
            <div className={styles.tickerTrackReverse}>
              {[0, 1].map((copy) => (
                <div className={styles.tickerGroup} key={copy}>
                  <span>PARCOURS FLUIDE</span>
                  <i>✦</i>
                  <span>SUIVI CONTINU</span>
                  <i>✦</i>
                  <span>DONNÉES MAÎTRISÉES</span>
                  <i>✦</i>
                  <span>PENSÉ POUR LE BÉNIN</span>
                  <i>✦</i>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.statsBar} aria-label="Engagements clés de la plateforme">
          <div className={styles.statsInner}>
            <AnimatedStat target={100} suffix=" %" label="Contrôle patient" sub="Chaque accès au dossier exige votre accord explicite." />
            <AnimatedStat target={24} suffix=" / 7" label="Accès continu" sub="Consultez vos ordonnances et votre QR NPI à tout moment." />
            <AnimatedStat target={4} suffix=" espaces" label="Parcours dédiés" sub="Patient, médecin, établissement et équipe de soins." />
          </div>
        </section>

        <section className={styles.cubeSection} aria-label="Accès rapides cubiques">
          <div className={styles.cubeInner}>
            <div className={styles.cubeHead} data-reveal="up">
              <span className={styles.sectionLabel}>FORMAT MOBILE ANDROID · ACCÈS CUBIQUES</span>
              <h2>Vos modules essentiels en <em>blocs carrés 3D.</em></h2>
            </div>
            <div className={styles.androidCubeGrid}>
              {androidCubes.map((cube, idx) => {
                const CubeIcon = cube.icon;
                const isExternalRoute = cube.href.startsWith("/");
                const cardClass = `${styles.androidCube} ${cube.tone === "dark" ? styles.androidCubeDark : ""}`;
                const inner = (
                  <>
                    <div className={styles.cubeTop}>
                      <span className={styles.cubeIcon}><CubeIcon size={22} /></span>
                      <span className={styles.cubeNum}>{cube.tag}</span>
                    </div>
                    <div className={styles.cubeBody}>
                      <strong>{cube.label}</strong>
                      <small>{cube.sub}</small>
                    </div>
                    <span className={styles.cubeArrow}><ArrowUpRight size={15} /></span>
                  </>
                );
                return isExternalRoute ? (
                  <Link
                    key={cube.label}
                    href={cube.href}
                    data-reveal={idx % 2 === 0 ? "left" : "right"}
                    className={cardClass}
                  >
                    {inner}
                  </Link>
                ) : (
                  <a
                    key={cube.label}
                    href={cube.href}
                    data-reveal={idx % 2 === 0 ? "left" : "right"}
                    className={cardClass}
                  >
                    {inner}
                  </a>
                );
              })}
            </div>
          </div>
        </section>

        <section className={styles.section} id="piliers">
          <div className={styles.sectionTop} data-reveal="up">
            <div>
              <span className={styles.sectionLabel}>01 / DÉCOUVRIR BTCsanté+</span>
              <h2>
                La santé se vit ensemble.
                <br />
                <em>Elle s’organise aussi ensemble.</em>
              </h2>
            </div>
            <p>Des outils adaptés à chaque acteur, pour retrouver l’essentiel et faciliter le parcours de soins.</p>
          </div>
          <div className={styles.serviceGrid}>
            <article data-reveal="left" className={`${styles.serviceCard} ${styles.patientCard}`}>
              <div className={styles.cardTop}>
                <span className={styles.cardIcon}>
                  <UserRound size={23} />
                </span>
                <span>01 / PATIENTS</span>
              </div>
              <h3>
                Votre santé,
                <br />à votre rythme.
              </h3>
              <p>Consultez votre dossier, retrouvez vos documents et gérez vos rendez-vous depuis votre espace personnel.</p>
              <button type="button" onClick={() => onAuthOpen("register")} className={styles.cardLink}>
                Créer mon compte <ArrowUpRight size={17} />
              </button>
            </article>
            <article data-reveal="zoom" className={styles.serviceCard}>
              <div className={styles.cardTop}>
                <span className={styles.cardIcon}>
                  <Stethoscope size={23} />
                </span>
                <span>02 / PROFESSIONNELS</span>
              </div>
              <h3>
                Au service de
                <br />
                votre pratique.
              </h3>
              <p>Un espace pour organiser votre activité et accéder aux informations autorisées dans votre établissement.</p>
              <button type="button" onClick={() => onAuthOpen("access")} className={styles.cardLink}>
                Demander un accès <ArrowUpRight size={17} />
              </button>
            </article>
            <article data-reveal="right" className={styles.serviceCard}>
              <div className={styles.cardTop}>
                <span className={styles.cardIcon}>
                  <Hospital size={23} />
                </span>
                <span>03 / ÉTABLISSEMENTS</span>
              </div>
              <h3>
                Mieux coordonner
                <br />
                vos équipes.
              </h3>
              <p>Des outils pour accompagner la gestion de l’établissement et les parcours de prise en charge.</p>
              <button type="button" onClick={() => onAuthOpen("access")} className={styles.cardLink}>
                Rejoindre la plateforme <ArrowUpRight size={17} />
              </button>
            </article>
          </div>
        </section>

        <ScrollStory onRegister={() => onAuthOpen("register")} />

        <section className={styles.section} id="fonctionnalites">
          <div className={styles.sectionTop} data-reveal="up">
            <div>
              <span className={styles.sectionLabel}>01B / FONCTIONNALITÉS EN ACTION</span>
              <h2>
                Six modules vivants,
                <br />
                <em>pensés au millimètre.</em>
              </h2>
            </div>
            <p>Chaque bloc rassemble un outil essentiel de votre suivi, animé en temps réel sur mobile comme sur ordinateur.</p>
          </div>

          <div className={styles.bentoGrid}>
            <article data-reveal="left" className={`${styles.bentoCard} ${styles.bentoHero} ${styles.bentoDark}`}>
              <div className={styles.bentoHead}>
                <span className={styles.bentoIcon}><QrCode size={22} /></span>
                <span className={styles.bentoTag}>IDENTITÉ SANTÉ</span>
              </div>
              <h3>Carte NPI &amp; QR code instantané</h3>
              <p>Présentez votre carte numérique à l’accueil d’un établissement pour accélérer l’identification sans jamais exposer vos soins sans accord.</p>
              <div className={styles.qrScannerMock} aria-hidden="true">
                <div className={styles.qrCodeBox}>
                  <QrCode size={42} />
                  <span className={styles.qrLaser} />
                </div>
                <div className={styles.qrMeta}>
                  <small>NPI VÉRIFIÉ</small>
                  <strong>BJ-2026-8492</strong>
                  <span>Scan prêt · Chiffrement actif</span>
                </div>
              </div>
            </article>

            <article data-reveal="zoom" className={`${styles.bentoCard} ${styles.bentoDark}`}>
              <div className={styles.bentoHead}>
                <span className={styles.bentoIcon}><Sparkles size={20} /></span>
                <span className={styles.bentoTag}>ASSISTANTE IA</span>
              </div>
              <h3>AYABA à votre écoute</h3>
              <p>Posez vos questions, préparez votre consultation et retrouvez vos repères cliniques indicatifs 24h/24.</p>
              <div className={styles.voiceBars} aria-hidden="true">
                <i /><i /><i /><i /><i /><i /><i />
              </div>
            </article>

            <article data-reveal="right" className={styles.bentoCard}>
              <div className={styles.bentoHead}>
                <span className={styles.bentoIcon}><Pill size={20} /></span>
                <span className={styles.bentoTag}>PRESCRIPTIONS</span>
              </div>
              <h3>Ordonnances &amp; sécurité</h3>
              <p>Téléchargez vos ordonnances en PDF et vérifiez automatiquement les risques d’interactions médicamenteuses.</p>
              <div className={styles.bentoStatusPill}>
                <ShieldCheck size={15} /> Contrôle interactions actif
              </div>
            </article>

            <article data-reveal="left" className={styles.bentoCard}>
              <div className={styles.bentoHead}>
                <span className={styles.bentoIcon}><HeartPulse size={20} /></span>
                <span className={styles.bentoTag}>CONSTANTES</span>
              </div>
              <h3>Tension, glycémie &amp; IMC</h3>
              <p>Suivez l’évolution de vos constantes vitales avec alertes visuelles claires et historique continu.</p>
              <svg className={styles.bentoSparkline} viewBox="0 0 180 42" aria-hidden="true">
                <path d="M4 30 C 24 28, 36 14, 54 19 C 72 24, 82 8, 102 12 C 122 16, 134 26, 152 10 L 176 15" />
              </svg>
            </article>

            <article data-reveal="zoom" className={styles.bentoCard}>
              <div className={styles.bentoHead}>
                <span className={styles.bentoIcon}><Compass size={20} /></span>
                <span className={styles.bentoTag}>PROXIMITÉ GPS</span>
              </div>
              <h3>Centres &amp; pharmacies proches</h3>
              <p>Localisez rapidement les hôpitaux, cliniques et pharmacies ouverts autour de vous au Bénin.</p>
              <div className={styles.radarMock} aria-hidden="true">
                <span className={styles.radarRing} />
                <span className={styles.radarRingDelay} />
                <MapPin size={18} />
              </div>
            </article>

            <article data-reveal="right" className={`${styles.bentoCard} ${styles.bentoWide}`}>
              <div className={styles.bentoWideCopy}>
                <div className={styles.bentoHead}>
                  <span className={styles.bentoIcon}><Droplets size={20} /></span>
                  <span className={styles.bentoTag}>BANQUE DE SANG &amp; URGENCES</span>
                </div>
                <h3>Réserves sanguines &amp; coordination vitale</h3>
                <p>Les établissements suivent les stocks par groupe sanguin en temps réel et déclenchent l’alerte donneurs dès qu’un seuil critique approche.</p>
              </div>
              <div className={styles.bloodBarsMock} aria-hidden="true">
                <div><span>O+</span><b><i style={{ width: "84%" }} /></b></div>
                <div><span>A+</span><b><i style={{ width: "68%" }} /></b></div>
                <div><span>B+</span><b><i style={{ width: "54%" }} /></b></div>
                <div><span>O-</span><b><i style={{ width: "38%" }} /></b></div>
              </div>
            </article>
          </div>
        </section>

        <section className={styles.pathSection} id="fonctionnement">
          <div className={styles.pathInner}>
            <div className={styles.pathHeading} data-reveal="left">
              <span className={styles.sectionLabel}>02 / UN PARCOURS INTERACTIF</span>
              <h2>
                De l’inscription
                <br />à votre suivi médical.
              </h2>
              <p>Explorez les 4 étapes clés de votre expérience BTCsanté+ sur mobile et ordinateur.</p>
              <div className={styles.processTabs} role="tablist" aria-label="Étapes de fonctionnement">
                {processSteps.map((step, index) => (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeStep === index}
                    key={step.number}
                    className={`${styles.processTab} ${activeStep === index ? styles.processTabActive : ""}`}
                    onClick={() => {
                      setAutoCycle(false);
                      setActiveStep(index);
                    }}
                  >
                    <b>{step.number}</b>
                    <span>{step.label}</span>
                  </button>
                ))}
              </div>
              <button type="button" className={styles.darkButton} onClick={() => onAuthOpen("register")}>
                Commencer maintenant <ArrowUpRight size={17} />
              </button>
            </div>

            <div className={styles.processShowcase} key={activeStep}>
              <div className={styles.processShowcaseHead}>
                <span className={styles.processShowcaseIcon}>
                  <StepIcon size={24} />
                </span>
                <div>
                  <small>{currentStep.label}</small>
                  <strong>Étape {currentStep.number} / 04</strong>
                </div>
              </div>
              <h3>{currentStep.title}</h3>
              <p>{currentStep.summary}</p>
              <ul className={styles.processHighlights}>
                {currentStep.highlights.map((item) => (
                  <li key={item}>
                    <Check size={16} /> <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className={styles.processProgress}>
                <i style={{ width: `${((activeStep + 1) / processSteps.length) * 100}%` }} />
              </div>
            </div>
          </div>
        </section>

        <section className={styles.ecosystemSection} id="ecosysteme">
          <div className={styles.ecosystemInner}>
            <div className={styles.ecosystemTop} data-reveal="up">
              <span className={styles.lightLabel}>02B / ARCHITECTURE UNIFIÉE</span>
              <h2>
                Quatre acteurs, <em>un seul flux de confiance.</em>
              </h2>
              <p>Sélectionnez un acteur pour voir comment les données circulent sous votre contrôle exclusif.</p>
            </div>

            <div className={styles.flowGrid}>
              <svg className={styles.flowConduits} viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true">
                <path d="M 150 60 Q 300 10, 450 60 T 750 60 T 1050 60" />
              </svg>
              {ecosystemNodes.map((node, index) => {
                const NodeIcon = node.icon;
                const isSelected = activeNode === index;
                return (
                  <button
                    type="button"
                    key={node.id}
                    data-reveal={index % 2 === 0 ? "left" : "right"}
                    className={`${styles.flowNode} ${isSelected ? styles.flowNodeActive : ""}`}
                    onClick={() => setActiveNode(index)}
                    aria-pressed={isSelected}
                  >
                    <div className={styles.flowNodeTop}>
                      <span className={styles.flowNodeIcon}>
                        <NodeIcon size={22} />
                      </span>
                      <span className={styles.flowNodeIndex}>0{index + 1}</span>
                    </div>
                    <small>{node.tag}</small>
                    <h3>{node.title}</h3>
                    <p>{node.subtitle}</p>
                    <span className={styles.flowNodePulse}>
                      <i /> {isSelected ? "Actif" : "Explorer"}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className={styles.flowDetailPanel} key={activeNode}>
              <div>
                <small>{ecosystemNodes[activeNode].tag}</small>
                <h3>{ecosystemNodes[activeNode].title}</h3>
                <p>{ecosystemNodes[activeNode].summary}</p>
              </div>
              <div className={styles.flowDetailChips}>
                {ecosystemNodes[activeNode].chips.map((chip) => (
                  <span key={chip}>
                    <Check size={14} /> {chip}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section} id="apercu-espaces" aria-labelledby="apercu-espaces-title">
          <div className={styles.sectionTop} data-reveal="up">
            <div>
              <span className={styles.sectionLabel}>02C / APERÇU VISUEL DES ESPACES</span>
              <h2 id="apercu-espaces-title">
                Découvrez chaque interface
                <br />
                <em>avant même d’ouvrir votre compte.</em>
              </h2>
            </div>
            <p>Naviguez entre les maquettes haute définition des espaces Patient, Médecin, Hôpital et Mobile Android.</p>
          </div>

          <div className={styles.previewTabs} role="tablist" aria-label="Aperçus des espaces BTCsanté+">
            {spacePreviews.map((space, index) => {
              const SpaceIcon = space.icon;
              const isSelected = activeSpace === index;
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  key={space.id}
                  onClick={() => setActiveSpace(index)}
                  className={`${styles.previewTabCube} ${isSelected ? styles.previewTabCubeActive : ""}`}
                >
                  <span className={styles.previewTabIcon}><SpaceIcon size={18} /></span>
                  <strong>{space.label}</strong>
                  <small>{space.tag}</small>
                </button>
              );
            })}
          </div>

          <div className={styles.previewStage} key={spacePreviews[activeSpace].id}>
            <div className={styles.previewFrame}>
              <Image
                src={spacePreviews[activeSpace].image}
                alt={spacePreviews[activeSpace].alt}
                width={1408}
                height={768}
                className={styles.previewMainImg}
              />
            </div>
            <div className={styles.previewCaption}>
              <div>
                <span className={styles.sectionLabel}>{spacePreviews[activeSpace].tag}</span>
                <h3>{spacePreviews[activeSpace].title}</h3>
                <p>{spacePreviews[activeSpace].description}</p>
              </div>
              <div className={styles.previewActions}>
                <button type="button" className={styles.primaryButton} onClick={() => onAuthOpen("register")}>
                  Ouvrir mon espace <ArrowUpRight size={17} />
                </button>
                <Link href="/espace" className={styles.outlineButton}>
                  Accéder à /espace <ArrowRight size={17} />
                </Link>
              </div>
            </div>
          </div>

          <div className={styles.previewThumbGrid}>
            {spacePreviews.map((space, index) => (
              <button
                type="button"
                key={space.id}
                onClick={() => setActiveSpace(index)}
                className={`${styles.previewThumbCard} ${activeSpace === index ? styles.previewThumbCardActive : ""}`}
              >
                <div className={styles.previewThumbMedia}>
                  <Image src={space.image} alt={space.alt} width={480} height={262} className={styles.previewThumbImg} />
                </div>
                <div className={styles.previewThumbMeta}>
                  <strong>{space.label}</strong>
                  <small>{space.tag}</small>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className={styles.section} id="securite">
          <div className={styles.security}>
            <div className={styles.securityCopy} data-reveal="left">
              <span className={styles.lightLabel}>03 / VOS DONNÉES, VOS DROITS</span>
              <h2>La confiance commence par le respect de votre vie privée.</h2>
              <p>
                Vos informations de santé sont personnelles. BTCsanté+ prévoit des autorisations et des accès adaptés aux rôles, que vous pouvez consulter et gérer depuis votre espace.
              </p>
              <Link href="/confidentialite" className={styles.whiteLink}>
                Comprendre vos droits <ArrowUpRight size={17} />
              </Link>
            </div>
            <div className={styles.securityList} data-reveal="right">
              <div>
                <span>
                  <LockKeyhole size={21} />
                </span>
                <div>
                  <strong>Des accès encadrés</strong>
                  <p>Le NPI identifie un patient, il ne donne pas à lui seul accès à son dossier.</p>
                </div>
              </div>
              <div>
                <span>
                  <ShieldCheck size={21} />
                </span>
                <div>
                  <strong>Des choix révocables</strong>
                  <p>Consultez vos autorisations et retirez celles que vous ne souhaitez plus maintenir.</p>
                </div>
              </div>
              <div>
                <span>
                  <ClipboardList size={21} />
                </span>
                <div>
                  <strong>Une démarche responsable</strong>
                  <p>La sécurité et le cadre juridique doivent faire l’objet de vérifications continues.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section} id="terrain">
          <div className={styles.sectionTop} data-reveal="up">
            <div>
              <span className={styles.sectionLabel}>03B / ANCRAGE AU BÉNIN</span>
              <h2>
                Pensé pour le terrain,
                <br />
                <em>de Cotonou à Parakou.</em>
              </h2>
            </div>
            <p>Des parcours conçus autour des réalités locales d’accueil, de mobilité et de continuité des soins.</p>
          </div>
          <div className={styles.trustGrid}>
            {fieldVoices.map((voice, idx) => (
              <article
                key={voice.city}
                data-reveal={idx === 0 ? "left" : idx === 1 ? "zoom" : "right"}
                className={styles.trustCard}
              >
                <div className={styles.trustTop}>
                  <span className={styles.trustQuoteIcon}><Quote size={18} /></span>
                  <span className={styles.trustBadge}>{voice.badge}</span>
                </div>
                <p className={styles.trustQuote}>« {voice.quote} »</p>
                <div className={styles.trustFoot}>
                  <strong>{voice.role}</strong>
                  <span><MapPin size={13} /> {voice.city}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.section} id="faq">
          <div className={styles.faqGrid}>
            <div className={styles.faqIntro} data-reveal="left">
              <span className={styles.sectionLabel}>04 / QUESTIONS FRÉQUENTES</span>
              <h2>
                Des réponses claires,
                <br />
                <em>sans jargon.</em>
              </h2>
              <p>Tout ce qu’il faut savoir avant de créer votre espace personnel ou professionnel.</p>
              <Link href="/contact" className={styles.textLink}>
                Poser une autre question <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className={styles.faqList} data-reveal="right">
              {faqItems.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.question} className={`${styles.faqItem} ${isOpen ? styles.faqItemOpen : ""}`}>
                    <button
                      type="button"
                      className={styles.faqQuestion}
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                    >
                      <span>{item.question}</span>
                      <ChevronDown size={18} />
                    </button>
                    <div className={styles.faqAnswerWrap}>
                      <div className={styles.faqAnswerInner}>
                        <p>{item.answer}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className={styles.directorySection}>
          <div className={styles.directoryInner} data-reveal="zoom">
            <div className={styles.directoryIcon}>
              <MapPin size={29} />
            </div>
            <div>
              <span className={styles.sectionLabel}>TROUVER UN ÉTABLISSEMENT</span>
              <h2>La santé près de chez vous.</h2>
              <p>
                Explorez l’annuaire public des structures de santé et pharmacies. Les informations peuvent être incomplètes : vérifiez-les avant de vous déplacer.
              </p>
            </div>
            <Link href="/annuaire" className={styles.darkButton}>
              Explorer l’annuaire <ArrowUpRight size={17} />
            </Link>
          </div>
        </section>

        <section className={styles.section} id="inscription">
          <div className={styles.finalPanel} data-reveal="zoom">
            <div>
              <span className={styles.sectionLabel}>PRENDRE SOIN, ENSEMBLE</span>
              <h2>Un premier pas vers une santé mieux connectée.</h2>
              <p>Créez votre espace patient ou découvrez les accès destinés aux professionnels de santé.</p>
            </div>
            <div className={styles.finalActions}>
              <button type="button" className={styles.primaryButton} onClick={() => onAuthOpen("register")}>
                Créer mon compte <ArrowUpRight size={17} />
              </button>
              <button type="button" className={styles.outlineButton} onClick={() => onAuthOpen("access")}>
                Je suis professionnel <ArrowUpRight size={17} />
              </button>
            </div>
          </div>
          <div className={styles.utilities}>
            <InstallAppButton />
            <PushNotificationControls />
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerBrand}>
            <Link href="/" className={styles.brand}>
              <Image src="/images/btcsante-plus-mark.svg" alt="" width={40} height={40} />
              <span>
                BTCsanté<b>+</b>
                <small>LA SANTÉ CONNECTÉE</small>
              </span>
            </Link>
            <p>Des outils numériques pour rapprocher les patients et les acteurs de santé au Bénin.</p>
          </div>
          <div>
            <h3>Explorer</h3>
            <Link href="/annuaire">Annuaire santé</Link>
            <Link href="/abonnement">Abonnements</Link>
            <Link href="/actualites">Actualités</Link>
            <Link href="/contact">Contact</Link>
          </div>
          <div>
            <h3>Votre espace</h3>
            <Link href="/inscription">Créer un compte</Link>
            <Link href="/connexion">Se connecter</Link>
            <Link href="/mot-de-passe-oublie">Mot de passe oublié</Link>
            <Link href="/confidentialite">Confidentialité et droits</Link>
          </div>
          <div className={styles.footerNote}>
            <span>
              <UsersRound size={20} />
            </span>
            <h3>Une question ?</h3>
            <p>Notre équipe est à votre écoute.</p>
            <Link href="/contact">
              Nous contacter <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
        <div className={styles.footerBottom}>
          <span>© {new Date().getFullYear()} BTCsanté+ Bénin</span>
          <span>Ensemble, pour une santé mieux connectée.</span>
          <Link href="/confidentialite">Politique de confidentialité</Link>
        </div>
      </footer>

      {showMobileDock && (
        <div className={styles.mobileDock} role="region" aria-label="Actions rapides mobile">
          <button type="button" className={styles.mobileDockLogin} onClick={() => onAuthOpen("login")}>
            Connexion
          </button>
          <button type="button" className={styles.mobileDockRegister} onClick={() => onAuthOpen("register")}>
            Créer un compte <ArrowUpRight size={16} />
          </button>
        </div>
      )}

      <AuthModal open={authOpen} initialStage={authStage} onClose={onAuthClose} onAuthenticated={onAuthenticated} toast={toast} />
    </div>
  );
}
