"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Activity, AlertCircle, ArrowRight, Bell, BedDouble, Building2, CalendarDays, Check, ChevronDown, ChevronRight, CircleHelp, ClipboardList, Droplets, FileBarChart2, FileHeart, FileText, Heart, HelpCircle, ScanLine, HeartPulse, Hospital, LayoutDashboard, LayoutGrid, LockKeyhole, LogOut, MapPin, MessageCircle, Package, Phone, Pill, Plus, Search, Settings2, ShieldCheck, ShoppingCart, Sparkles, Stethoscope, UserCheck, UserRound, Users, Wallet, WifiOff, X, type LucideIcon } from "lucide-react";
import { AdminPage } from "@/components/admin-pages";
import { AuthModal } from "@/components/auth-modal";
import { DoctorPage } from "@/components/doctor-pages";
import { HospitalPage } from "@/components/hospital-pages";
import { PatientPage } from "@/components/patient-pages";
import { AyabaPage, AyabaPanel } from "@/components/ayaba-assistant";
import { ThemeToggle } from "@/components/theme-toggle";
import { PushNotificationControls } from "@/components/push-notifications";
import { ProfessionalWorkspace } from "@/components/professional-workspace";
import { isLimitedProfessional } from "@/lib/professional-roles";
import { WelcomeScreen } from "@/components/welcome-screen";
import { Avatar, Modal, firstName, type ActionResult, type ScreenProps } from "@/components/shared";
import { SkeletonCard, SkeletonText, SkeletonGrid, SkeletonList, PageTransition, PulseBadge } from "@/components/skeleton";
import type { BootstrapData, Role } from "@/lib/types";
import { sessionHeaders, setSessionToken } from "@/lib/session-client";
import { SubscriptionPaymentPageClient } from "@/app/abonnement/paiement/subscription-payment-page-client";

type NavItem = { id: string; label: string; icon: LucideIcon; badge?: string };
type NavGroup = { title: string; items: NavItem[]; collapsible?: boolean; hidden?: boolean; icon?: LucideIcon };
const navigation: Record<Role, NavGroup[]> = {
  patient: [
    { title: "MON ESPACE SANTÉ", items: [
      { id: "overview", label: "Accueil", icon: LayoutDashboard },
      { id: "appointments", label: "Mes rendez-vous", icon: CalendarDays },
      { id: "records", label: "Mon dossier médical", icon: FileHeart },
    ] },
    // Dossier subsections stay navigable from the dossier, without crowding the sidebar.
    { title: "DOSSIER", hidden: true, items: [
      { id: "prescriptions", label: "Ordonnances", icon: Pill },
      { id: "results", label: "Résultats", icon: Activity },
      { id: "history", label: "Historique", icon: ClipboardList },
    ] },
    { title: "Mon compte", collapsible: true, icon: UserRound, items: [
      { id: "profile", label: "Mon profil", icon: UserRound },
      { id: "privacy", label: "Confidentialité & droits", icon: ShieldCheck },
      { id: "settings", label: "Paramètres & sécurité", icon: Settings2 },
    ] },
    { title: "Autres services", collapsible: true, icon: Plus, items: [
      { id: "notifications", label: "Notifications", icon: Bell },
      { id: "locations", label: "Trouver un centre", icon: MapPin },
      { id: "payments", label: "Paiements", icon: Wallet },
      { id: "donations", label: "Don de sang", icon: Droplets },
      { id: "identity", label: "Rechercher un NPI", icon: ScanLine },
      { id: "assistant", label: "Assistant santé", icon: Sparkles },
      { id: "ayaba", label: "AYABA · Aide", icon: HelpCircle },
    ] },
  ],
  doctor: [
    { title: "MON ACTIVITÉ", items: [{ id: "overview", label: "Accueil", icon: LayoutDashboard }, { id: "agenda", label: "Mon agenda", icon: CalendarDays }, { id: "patients", label: "Mes patients", icon: Users }, { id: "consultations", label: "Consultations", icon: Stethoscope }, { id: "prescriptions", label: "Ordonnances", icon: Pill }] },
    { title: "Outils & compte", collapsible: true, icon: Settings2, items: [{ id: "identity", label: "Rechercher un NPI", icon: ScanLine }, { id: "audit", label: "Journal d’audit", icon: ShieldCheck }, { id: "subscription", label: "Mon abonnement", icon: Wallet }, { id: "ayaba", label: "AYABA · Aide", icon: HelpCircle }, { id: "settings", label: "Paramètres", icon: Settings2 }] },
  ],
  hospital: [
    { title: "MON ÉTABLISSEMENT", items: [{ id: "overview", label: "Accueil", icon: LayoutDashboard }, { id: "agenda", label: "Rendez-vous", icon: CalendarDays }, { id: "patients", label: "Patients & dossiers", icon: Users }, { id: "doctors", label: "Équipe médicale", icon: Stethoscope }, { id: "services", label: "Services & lits", icon: BedDouble }, { id: "pharmacy", label: "Pharmacie & stocks", icon: Pill }] },
    { title: "Gestion", collapsible: true, icon: ClipboardList, items: [{ id: "orders", label: "Commandes", icon: ShoppingCart }, { id: "finances", label: "Ventes & finances", icon: Wallet }, { id: "blood", label: "Stock de sang", icon: Droplets }, { id: "reports", label: "Rapports", icon: FileBarChart2 }] },
    { title: "Outils & compte", collapsible: true, icon: Settings2, items: [{ id: "identity", label: "Rechercher un NPI", icon: ScanLine }, { id: "audit", label: "Journal d’audit", icon: ShieldCheck }, { id: "subscription", label: "Mon abonnement", icon: Wallet }, { id: "ayaba", label: "AYABA · Aide", icon: HelpCircle }, { id: "settings", label: "Paramètres", icon: Settings2 }] },
  ],
  admin: [
    { title: "ADMINISTRATION", items: [{ id: "overview", label: "Vue nationale", icon: LayoutDashboard }, { id: "access", label: "Demandes d’accès", icon: UserCheck }, { id: "users", label: "Utilisateurs", icon: Users }, { id: "hospitals", label: "Établissements", icon: Hospital }] },
    { title: "Supervision", collapsible: true, icon: ClipboardList, items: [{ id: "patients", label: "Patients", icon: UserRound }, { id: "identity", label: "Rechercher un NPI", icon: ScanLine }, { id: "payments", label: "Paiements soins", icon: Wallet }, { id: "subscription-payments", label: "Abonnements & paiements", icon: Check }, { id: "statistics", label: "Statistiques", icon: FileBarChart2 }, { id: "communication", label: "Communication", icon: MessageCircle }, { id: "privacy", label: "Droits des patients", icon: LockKeyhole }, { id: "audit", label: "Journal d’audit", icon: ShieldCheck }, { id: "ayaba", label: "AYABA · Aide", icon: HelpCircle }, { id: "settings", label: "Paramètres", icon: Settings2 }] },
  ],
};
const roleNames: Record<Role, string> = { patient: "Patient", doctor: "Médecin", hospital: "Hôpital", admin: "Admin BTCsanté+" };

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => { window.removeEventListener("online", callback); window.removeEventListener("offline", callback); };
}
const getOnlineSnapshot = () => navigator.onLine;
const getServerOnlineSnapshot = () => true;

export function DashboardApp({ initialAuthenticated = false }: { initialAuthenticated?: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<BootstrapData | null>(null);
  const [page, setPage] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [ayabaOpen, setAyabaOpen] = useState(false);
  const [roleMenu, setRoleMenu] = useState(false);
  const [notificationMenu, setNotificationMenu] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [patientSections, setPatientSections] = useState<Record<string, boolean>>({});
  const [authOpen, setAuthOpen] = useState(false);
  const [authStage, setAuthStage] = useState<"login" | "register" | "access">("login");
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const online = useSyncExternalStore(subscribeOnline, getOnlineSnapshot, getServerOnlineSnapshot);
  const [toastState, setToastState] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toast = useCallback((message: string, type: "success" | "error" = "success") => {
    setToastState({ message, type });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastState(null), 5000);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/bootstrap", { cache: "no-store", headers: sessionHeaders() });
      const result = await response.json();
      if (response.status === 401) { setSessionToken(null); setData(null); setLoadError("AUTH_REQUIRED"); return; }
      if (response.status === 402 && result.code === "SUBSCRIPTION_REQUIRED") { router.replace("/espace/abonnement"); return; }
      if (!response.ok) throw new Error(result.error || "Chargement impossible.");
      setData(result as BootstrapData);
      setLoadError("");
    } catch (error) { setLoadError(error instanceof Error ? error.message : "Connexion indisponible."); }
    finally { setLoading(false); }
  }, [router]);

  useEffect(() => {
    // Restore a dashboard section after a reload; validity is checked against the role.
    const section = window.location.hash.slice(1);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (/^[a-z-]+$/.test(section)) setPage(section);
    localStorage.removeItem("sante_offline_snapshot");
    if (localStorage.getItem("sante_large_text") === "true") document.documentElement.classList.add("large-text");
    refresh();
    return undefined;
  }, [refresh]);

  // Refresh only the signed-in user's notifications while the app is visible.
  useEffect(() => {
    if (!data?.user.id) return;
    let cancelled = false;
    const updateNotifications = async () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      try {
        const response = await fetch("/api/notifications", { cache: "no-store", headers: sessionHeaders() });
        if (!response.ok) return;
        const result = await response.json();
        if (!cancelled && Array.isArray(result.notifications)) setData((current) => current ? { ...current, notifications: result.notifications } : current);
      } catch { /* Keep the last in-app list until connectivity returns. */ }
    };
    const interval = window.setInterval(updateNotifications, 30_000);
    document.addEventListener("visibilitychange", updateNotifications);
    return () => { cancelled = true; window.clearInterval(interval); document.removeEventListener("visibilitychange", updateNotifications); };
  }, [data?.user.id]);

  const go = useCallback((target: string) => {
    setPage(target); setMobileMenu(false); setNotificationMenu(false); setRoleMenu(false); setSearch("");
    const group = Object.values(navigation).flat().find((item) => item.collapsible && item.items.some((entry) => entry.id === target));
    if (group) setPatientSections((current) => ({ ...current, [group.title]: true }));
    window.history.replaceState(null, "", target === "overview" ? window.location.pathname : `#${target}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const expiresAt = data?.professionalSubscription?.validUntil;
    if (!expiresAt || !data?.professionalSubscription?.active || !["doctor", "hospital"].includes(data.user.role)) return;
    const checkExpiry = () => {
      if (new Date(expiresAt).getTime() <= Date.now()) {
        setData(null);
        router.replace("/espace/abonnement");
      }
    };
    checkExpiry();
    const interval = window.setInterval(checkExpiry, 30_000);
    return () => window.clearInterval(interval);
  }, [data?.professionalSubscription, data?.user.role, router]);

  const act = useCallback(async (action: string, payload: Record<string, unknown> = {}): Promise<ActionResult> => {
    if (!navigator.onLine) { toast("Cette action nécessite une connexion internet.", "error"); throw new Error("Mode hors ligne"); }
    try {
      const response = await fetch("/api/actions", { method: "POST", headers: sessionHeaders({ "Content-Type": "application/json" }), body: JSON.stringify({ action, ...payload }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Une erreur est survenue.");
      await refresh();
      if (result.message) toast(result.message);
      return result as ActionResult;
    } catch (error) {
      toast(error instanceof Error ? error.message : "Une erreur est survenue.", "error");
      throw error;
    }
  }, [refresh, toast]);

  const logout = async () => {
    await fetch("/api/auth", { method: "POST", headers: sessionHeaders({ "Content-Type": "application/json" }), body: JSON.stringify({ action: "logout" }) });
    setSessionToken(null);
    setRoleMenu(false);
    toast("Vous êtes déconnecté(e).");
    router.replace("/connexion"); router.refresh();
  };

  if (!data && !loading && loadError === "AUTH_REQUIRED" && !initialAuthenticated) return <WelcomeScreen authOpen={authOpen} authStage={authStage} onAuthClose={() => setAuthOpen(false)} onAuthOpen={(stage) => { setAuthStage(stage ?? "login"); setAuthOpen(true); }} onAuthenticated={async () => { await refresh(); go("overview"); }} toast={toast} />;
  if (!data) return (
    <div className="loading-screen page-transition">
      <div className="loading-brand"><span className="brand-mark logo-image-mark"><Image src="/images/btcsante-plus-mark.svg" alt="" width={38} height={38} /></span><span>BTCsanté<span>+</span></span></div>
      <div className="spinner" />
      <p>{loading ? "Préparation de votre espace santé…" : loadError || "Connexion indisponible."}</p>
      {!loading && <button className="btn btn-primary" onClick={() => { setLoading(true); refresh(); }}>Réessayer <ArrowRight size={16} /></button>}
    </div>
  );

  if (isLimitedProfessional(data.user.role) || data.user.role === "secretary") return <ProfessionalWorkspace data={data} act={act} logout={logout} />;

  const role = (data.user.role in navigation ? data.user.role : "patient") as Role;
  const groups = navigation[role];
  const validPage = groups.some((group) => group.items.some((item) => item.id === page)) ? page : "overview";
  const activeItem = groups.flatMap((group) => group.items).find((item) => item.id === validPage);
  const activeNavigation = role === "patient" && ["prescriptions", "results", "history"].includes(validPage) ? "records" : validPage;
  const unread = data.notifications.filter((item) => !item.isRead).length;
  const professionalSubscription = data.professionalSubscription;
  const subscriptionDaysRemaining = professionalSubscription?.validUntil
    ? Math.max(0, Math.ceil((new Date(professionalSubscription.validUntil).getTime() - new Date(data.serverTime).getTime()) / 86400000))
    : null;
  const screenProps: ScreenProps = { data, go, act, refresh, toast, search, selectedPatientId, setSelectedPatientId, openEmergency: () => setEmergencyOpen(true) };
  const searchSubmit = (event: FormEvent) => { event.preventDefault(); if (role === "patient") setPage("appointments"); else if (role === "admin") setPage("users"); else setPage("patients"); setMobileMenu(false); };

  const mobileNavItems: Record<Role, Array<{ id: string; label: string; icon: LucideIcon }>> = {
    patient: [
      { id: "overview", label: "Accueil", icon: LayoutDashboard },
      { id: "appointments", label: "RDV", icon: CalendarDays },
      { id: "records", label: "Dossier", icon: FileHeart },
      { id: "locations", label: "Centres", icon: MapPin },
    ],
    doctor: [
      { id: "overview", label: "Accueil", icon: LayoutDashboard },
      { id: "agenda", label: "Agenda", icon: CalendarDays },
      { id: "patients", label: "Patients", icon: Users },
      { id: "consultations", label: "Consulter", icon: Stethoscope },
    ],
    hospital: [
      { id: "overview", label: "Accueil", icon: LayoutDashboard },
      { id: "agenda", label: "Agenda", icon: CalendarDays },
      { id: "patients", label: "Patients", icon: Users },
      { id: "pharmacy", label: "Stocks", icon: Pill },
    ],
    admin: [
      { id: "overview", label: "Accueil", icon: LayoutDashboard },
      { id: "access", label: "Demandes", icon: UserCheck },
      { id: "users", label: "Comptes", icon: Users },
      { id: "hospitals", label: "Centres", icon: Hospital },
    ],
  };

  return (
    <div className="app-shell page-transition">
      {mobileMenu && <button className="mobile-overlay" onClick={() => setMobileMenu(false)} aria-label="Fermer le menu" />}
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <span className="brand-mark logo-image-mark"><Image src="/images/btcsante-plus-mark.svg" alt="" width={38} height={38} /></span>
          <div><strong>BTCsanté<span>+</span></strong><small>LA SANTÉ CONNECTÉE</small></div>
          <button className="mobile-close icon-button" onClick={() => setMobileMenu(false)} aria-label="Fermer le menu"><X size={19} /></button>
        </div>
        <div className="sidebar-scroll">
          {groups.filter((group) => !group.hidden).map((group) => {
            const expanded = patientSections[group.title] ?? true;
            return (
            <div className="nav-group" key={group.title}>
              {group.collapsible ? <button className="nav-item patient-group-toggle" type="button" aria-expanded={expanded} onClick={() => setPatientSections((current) => ({ ...current, [group.title]: !(current[group.title] ?? true) }))}>
                {group.icon && <group.icon size={19} />}<span>{group.title}</span><ChevronDown size={16} className={expanded ? "patient-group-chevron-open" : "patient-group-chevron"} />
              </button> : <div className="nav-label">{group.title}</div>}
              {(!group.collapsible || expanded) && group.items.map((item) => {
                const Icon = item.icon;
                const badge = item.id === "notifications" ? unread : item.id === "access" ? data.requests.filter((request) => request.status === "en attente").length : 0;
                return (
                  <button
                    className={`nav-item ${activeNavigation === item.id ? "active" : ""}`}
                    key={item.id}
                    onClick={() => go(item.id)}
                    aria-current={activeNavigation === item.id ? "page" : undefined}
                  >
                    <Icon size={19} strokeWidth={activeNavigation === item.id ? 2.25 : 1.9} />
                    <span>{item.label}</span>
                    {badge > 0 && <PulseBadge className="nav-badge">{badge}</PulseBadge>}
                  </button>
                );
              })}
            </div>
            );
          })}
          <div className="sidebar-help">
            <div className="sidebar-help-icon"><MessageCircle size={20} /></div>
            <strong>Besoin d’aide ?</strong>
            <p>Nous sommes là pour vous accompagner.</p>
            <button onClick={() => setAyabaOpen(true)}>Demander à AYABA <ArrowRight size={15} /></button>
          </div>
          {role === "patient" && (
            <button className="sidebar-emergency" onClick={() => setEmergencyOpen(true)}>
              <HeartPulse size={18} />Urgence médicale<ChevronRight size={15} />
            </button>
          )}
        </div>
        <div className="sidebar-footer">
          <Avatar name={data.user.fullName} size={37} />
          <div><strong>{data.user.fullName}</strong><span>{roleNames[role]}</span></div>
          <button className="icon-button sidebar-footer-more" onClick={() => setRoleMenu(!roleMenu)} aria-label="Changer de profil">
            <ChevronDown size={16} />
          </button>
        </div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className={`mobile-menu-button ${mobileMenu ? "active" : ""}`} onClick={() => setMobileMenu(true)} aria-label="Ouvrir le menu">
              <span className="mobile-menu-button-icon" aria-hidden="true"><LayoutGrid size={17} /></span>
              <span>Menu</span>
            </button>
            <div className="breadcrumb">
              <span>{role === "admin" ? "Administration" : role === "hospital" ? "Établissement" : role === "doctor" ? "Espace médecin" : "Espace patient"}</span>
              <ChevronRight size={15} />
              <strong>{activeItem?.label || "Vue d’ensemble"}</strong>
            </div>
          </div>
          <div className="topbar-right">
            <form className="top-search" onSubmit={searchSubmit}>
              <Search size={18} />
              <input ref={searchInputRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder={role === "patient" ? "Rechercher un rendez-vous…" : role === "admin" ? "Rechercher un utilisateur…" : "Rechercher un patient…"} aria-label="Recherche globale" />
              <span>⌘ K</span>
            </form>
            <button
              type="button"
              className="btn btn-primary btn-sm topbar-quick-action"
              aria-label={role === "patient" ? "Mes rendez-vous" : role === "doctor" ? "Nouvelle consultation" : role === "hospital" ? "Patients et dossiers" : "Demandes d’accès"}
              onClick={() => go(role === "patient" ? "appointments" : role === "doctor" ? "consultations" : role === "hospital" ? "patients" : "access")}
            >
              <Plus size={15} />
              <span>{role === "patient" ? "Rendez-vous" : role === "doctor" ? "Consultation" : role === "hospital" ? "Dossiers" : "Demandes"}</span>
            </button>
            <span className="topbar-divider" />
            <ThemeToggle compact />
            <span className="topbar-divider" />
            <div className="topbar-popover-wrap">
              <button className="top-icon-button" onClick={() => { setNotificationMenu(!notificationMenu); setRoleMenu(false); }} aria-label="Notifications">
                <Bell size={20} />
                {unread > 0 && <PulseBadge className="nav-badge-small">{unread}</PulseBadge>}
              </button>
              {notificationMenu && (
                <div className="popover notification-popover">
                  <div className="popover-head"><strong>Notifications</strong><span>{unread} non lue{unread > 1 ? "s" : ""}</span></div>
                  {data.notifications.length ? data.notifications.slice(0, 4).map((item) => (
                    <button
                      className={`popover-notice ${!item.isRead ? "unread" : ""}`}
                      key={item.id}
                      onClick={() => { if (!item.isRead) act("markNotification", { id: item.id }).catch(() => {}); }}
                    >
                      <span className="popover-notice-icon"><Bell size={16} /></span>
                      <span><strong>{item.title}</strong><small>{item.message}</small></span>
                    </button>
                  )) : (
                    <div className="popover-empty">Vous n’avez aucune notification.</div>
                  )}
                  <PushNotificationControls />
                  {role === "patient" && <button className="popover-link" onClick={() => go("notifications")}>Voir toutes les notifications <ArrowRight size={15} /></button>}
                </div>
              )}
            </div>
            <span className="topbar-divider" />
            <div className="topbar-popover-wrap">
              <button className="profile-trigger" onClick={() => { setRoleMenu(!roleMenu); setNotificationMenu(false); }} aria-label="Ouvrir le menu de profil">
                <Avatar name={data.user.fullName} size={37} />
                <ChevronDown size={16} />
              </button>
              {roleMenu && (
                <div className="popover profile-popover">
                  <div className="profile-popover-user">
                    <Avatar name={data.user.fullName} size={43} />
                    <div><strong>{data.user.fullName}</strong><span>{data.user.email}</span></div>
                  </div>
                  <div className="profile-menu-title">COMPTE</div>
                  <div className="profile-popover-actions">
                    <button onClick={() => { setAuthOpen(true); setRoleMenu(false); }}><UserRound size={16} />Connexion / inscription</button>
                    <button onClick={logout}><LogOut size={16} />Se déconnecter</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
        {!online && (
          <div className="offline-banner page-transition">
            <WifiOff size={16} />
            Vous êtes hors ligne. Les dossiers médicaux ne sont jamais enregistrés localement ; reconnectez-vous pour les consulter.
          </div>
        )}
        <main className="content-area">
          {professionalSubscription && subscriptionDaysRemaining !== null && subscriptionDaysRemaining <= 7 && (
            <div className="offline-banner page-transition">
              <ShieldCheck size={16} />
              {professionalSubscription.isTrial
                ? `Votre essai gratuit se termine dans ${subscriptionDaysRemaining} jour${subscriptionDaysRemaining > 1 ? "s" : ""}.`
                : `Votre abonnement se termine dans ${subscriptionDaysRemaining} jour${subscriptionDaysRemaining > 1 ? "s" : ""}.`}
              <button className="text-link" onClick={() => go("subscription")}>Renouveler</button>
            </div>
          )}
          <PageTransition key={validPage}>
            {validPage === "subscription" && (role === "doctor" || role === "hospital") ? <SubscriptionPaymentPageClient initialPlan={role === "hospital" ? "professionnel" : "essentiel"} embedded /> : role === "patient" ? (validPage === "ayaba" ? <AyabaPage /> : <PatientPage page={validPage} {...screenProps} />) : role === "doctor" ? (validPage === "ayaba" ? <AyabaPage /> : <DoctorPage page={validPage} {...screenProps} />) : role === "hospital" ? (validPage === "ayaba" ? <AyabaPage /> : <HospitalPage page={validPage} {...screenProps} />) : (validPage === "ayaba" ? <AyabaPage /> : <AdminPage page={validPage} {...screenProps} />)}
          </PageTransition>
          <footer className="app-footer">
            <span>© {new Date().getFullYear()} BTCsanté+ Bénin. Tous droits réservés.</span>
            <span><ShieldCheck size={14} />Vos données de santé, notre priorité</span>
            <a href="/confidentialite">Confidentialité</a>
          </footer>
        </main>
      </div>
      <button className="ayaba-launcher" onClick={() => setAyabaOpen(true)} aria-label="Ouvrir AYABA, assistante BTCsanté+">
        <Sparkles size={17} />AYABA
      </button>
      <nav className="mobile-bottom-nav" aria-label="Navigation rapide mobile">
        {mobileNavItems[role].map((item) => {
          const Icon = item.icon;
          const active = activeNavigation === item.id;
          return (
            <button
              type="button"
              key={item.id}
              className={`mobile-bottom-item ${active ? "active" : ""}`}
              onClick={() => go(item.id)}
              aria-current={active ? "page" : undefined}
            >
              <span className="mobile-bottom-icon"><Icon size={19} strokeWidth={active ? 2.3 : 1.9} /></span>
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          className={`mobile-bottom-item ${mobileMenu ? "active" : ""}`}
          onClick={() => setMobileMenu(true)}
          aria-label="Plus de rubriques"
        >
          <span className="mobile-bottom-icon"><LayoutGrid size={19} /></span>
          <span>Menu</span>
        </button>
      </nav>
      <AyabaPanel open={ayabaOpen} onClose={() => setAyabaOpen(false)} />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onAuthenticated={async () => { await refresh(); go("overview"); }} toast={toast} />
      <Modal open={emergencyOpen} onClose={() => setEmergencyOpen(false)} title="Besoin d’aide urgente ?" subtitle="Au Bénin, ces services sont joignables directement par téléphone." size="small">
        <div className="emergency-modal-intro">
          <AlertCircle size={20} />
          En cas d’urgence vitale, appelez immédiatement les secours. N’attendez pas une réponse en ligne.
        </div>
        <div className="emergency-numbers">
          <a href="tel:112"><span className="emergency-number-icon samu"><HeartPulse size={22} /></span><span><strong>SAMU Bénin</strong><small>Urgences médicales</small></span><b>112</b><Phone size={18} /></a>
          <a href="tel:118"><span className="emergency-number-icon fire"><Activity size={22} /></span><span><strong>Sapeurs-pompiers</strong><small>Secours & incendies</small></span><b>118</b><Phone size={18} /></a>
          <a href="tel:117"><span className="emergency-number-icon police"><ShieldCheck size={22} /></span><span><strong>Police Républicaine</strong><small>Sécurité & assistance</small></span><b>117</b><Phone size={18} /></a>
        </div>
        <p className="emergency-source">Numéros confirmés par les sources publiques béninoises et consulaires. Appels selon disponibilité de votre réseau.</p>
      </Modal>
      {toastState && (
        <div className={`toast-message toast-enter ${toastState.type}`} role="status" aria-live="polite">
          <span>{toastState.type === "success" ? <Check size={17} /> : <AlertCircle size={17} />}</span>
          {toastState.message}
          <div className="toast-progress"></div>
          <button onClick={() => setToastState(null)} aria-label="Fermer"><X size={16} /></button>
        </div>
      )}
    </div>
  );
}
