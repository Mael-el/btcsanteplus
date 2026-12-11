"use client";

import { useState, type FormEvent } from "react";
import { Bell, CalendarDays, Check, ChevronRight, Clock3, LogOut, ShieldCheck, Stethoscope } from "lucide-react";
import { PushNotificationControls } from "@/components/push-notifications";
import { AdmissionPanel } from "@/components/admission-panel";
import { ThemeToggle } from "@/components/theme-toggle";
import { professionalRoleLabels } from "@/lib/professional-roles";
import type { BootstrapData } from "@/lib/types";
import type { ActionResult } from "@/components/shared";
import styles from "./professional-workspace.module.css";

type Props = { data: BootstrapData; act: (action: string, payload?: Record<string, unknown>) => Promise<ActionResult>; logout: () => Promise<void> };
const date = (value: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short" }).format(new Date(value));

export function ProfessionalWorkspace({ data, act, logout }: Props) {
  const secretary = data.user.role === "secretary";
  const nurse = data.user.role === "nurse" && Boolean(data.user.hospitalId) && data.user.careAccessVerified;
  const [section, setSection] = useState<"home" | "notifications" | "admissions">("home");
  const [editing, setEditing] = useState<number | null>(null);
  const [newDate, setNewDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [filter, setFilter] = useState("");
  const [dayFilter, setDayFilter] = useState<"all" | "today">("all");
  const unread = data.notifications.filter((item) => !item.isRead).length;
  const nowDate = new Date(data.serverTime);
  const agenda = (data.secretaryAppointments || []).filter((item) => item.status === "confirmé" && new Date(item.scheduledAt).getTime() > nowDate.getTime());
  const todayCount = agenda.filter((item) => new Date(item.scheduledAt).toDateString() === nowDate.toDateString()).length;
  const filtered = agenda.filter((item) => {
    if (dayFilter === "today" && new Date(item.scheduledAt).toDateString() !== nowDate.toDateString()) return false;
    return `${item.patientName} ${item.npi || ""} ${item.doctorName}`.toLocaleLowerCase("fr").includes(filter.toLocaleLowerCase("fr"));
  });
  async function perform(action: string, payload: Record<string, unknown> = {}) {
    setBusy(true); setFeedback("");
    try { const result = await act(action, payload); setFeedback(typeof result.message === "string" ? result.message : "Modifications enregistrées."); return true; }
    catch (error) { setFeedback(error instanceof Error ? error.message : "Action impossible. Réessayez."); return false; }
    finally { setBusy(false); }
  }
  async function reschedule(event: FormEvent, id: number) {
    event.preventDefault();
    const parsed = new Date(newDate);
    if (!Number.isFinite(parsed.getTime()) || parsed.getTime() <= Date.now()) { setFeedback("Choisissez une date future valide."); return; }
    if (await perform("secretaryReschedule", { id, scheduledAt: parsed.toISOString() })) { setEditing(null); setNewDate(""); }
  }
  return <div className={styles.workspace}>
    <header className={styles.header}><div className={styles.brand}><span><Stethoscope size={21} /></span><strong>BTCsanté<em>+</em></strong></div><div className={styles.headerActions}><ThemeToggle compact /><button onClick={() => setSection("notifications")} aria-label={`Notifications, ${unread} non lues`}><Bell size={18} />{unread > 0 && <b>{unread}</b>}</button><button onClick={() => { void logout(); }}><LogOut size={17} /><span>Déconnexion</span></button></div></header>
    <main className={styles.main}>
      <div className={styles.welcome} data-rise><div><p className={styles.eyebrow}>{secretary ? "ACCUEIL & ORGANISATION" : "ESPACE PROFESSIONNEL"}</p><h1>Bonjour, {data.user.fullName}.</h1><p>{professionalRoleLabels[data.user.role]}{(secretary || nurse) && data.secretaryHospital ? ` · ${data.secretaryHospital}` : ""}</p></div><span><CalendarDays size={16} />{date(data.serverTime)}</span></div>
      <nav className={styles.nav} aria-label="Espace professionnel" data-rise><button aria-current={section === "home" ? "page" : undefined} onClick={() => setSection("home")}>{secretary ? "Agenda" : "Accueil"}</button>{(secretary || nurse) && <button aria-current={section === "admissions" ? "page" : undefined} onClick={() => setSection("admissions")}>Prises en charge</button>}<button aria-current={section === "notifications" ? "page" : undefined} onClick={() => setSection("notifications")}>Notifications {unread > 0 && <b>{unread}</b>}</button></nav>
      {section === "home" && <div className={styles.summaryStrip}>
        {secretary && <button type="button" className={styles.summaryTile} onClick={() => setDayFilter("today")}><span><Clock3 size={19} /></span><div><strong>{todayCount}</strong><span>RDV aujourd’hui</span></div></button>}
        {secretary && <button type="button" className={styles.summaryTile} onClick={() => setDayFilter("all")}><span><CalendarDays size={19} /></span><div><strong>{agenda.length}</strong><span>RDV à venir</span></div></button>}
        {(secretary || nurse) && <button type="button" className={styles.summaryTile} onClick={() => setSection("admissions")}><span><Stethoscope size={19} /></span><div><strong>{(data.admissions || []).length}</strong><span>Prises en charge actives</span></div></button>}
        <button type="button" className={styles.summaryTile} onClick={() => setSection("notifications")}><span><Bell size={19} /></span><div><strong>{unread}</strong><span>Notification{unread > 1 ? "s" : ""} non lue{unread > 1 ? "s" : ""}</span></div></button>
      </div>}
      {feedback && <p className={styles.feedback} role="status">{feedback}</p>}
      {section === "home" ? <div className={styles.layout}><section className={styles.card} data-rise>
        {secretary ? <><div className={styles.title}><div><p className={styles.eyebrow}>RENDEZ-VOUS À VENIR</p><h2>Agenda de l’établissement</h2><p>{agenda.length} rendez-vous confirmé{agenda.length === 1 ? "" : "s"} dans la liste chargée</p></div><span className={styles.icon}><CalendarDays size={21} /></span></div><div className={styles.filterTabs}><button type="button" aria-pressed={dayFilter === "all"} onClick={() => setDayFilter("all")}>Tous ({agenda.length})</button><button type="button" aria-pressed={dayFilter === "today"} onClick={() => setDayFilter("today")}>Aujourd’hui ({todayCount})</button></div><label className={styles.search}><span>Rechercher un patient, NPI ou médecin</span><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Nom, NPI ou médecin…" /></label>
        {filtered.length ? <div className={styles.list}>{filtered.map((item) => <article className={styles.appointment} key={item.id}><div><strong>{item.patientName}</strong><p>{item.npi || "NPI non renseigné"} · {item.doctorName}</p><span><Clock3 size={14} />{date(item.scheduledAt)}</span></div><div className={styles.buttons}><button disabled={busy} onClick={() => { setEditing(editing === item.id ? null : item.id); setNewDate(""); }}>Déplacer</button><button disabled={busy} onClick={() => { if (window.confirm(`Annuler le rendez-vous de ${item.patientName} ? Le patient et le médecin seront notifiés.`)) void perform("secretaryCancel", { id: item.id }); }}>Annuler</button></div>{editing === item.id && <form className={styles.reschedule} onSubmit={(event) => { void reschedule(event, item.id); }}><label>Nouvelle date et heure<input type="datetime-local" value={newDate} onChange={(event) => setNewDate(event.target.value)} required /></label><p>Vérifiez l’horaire avec le patient et le médecin. Les disponibilités ne sont pas synchronisées ; le consentement médical n’est pas prolongé automatiquement.</p><button disabled={busy}>Confirmer le déplacement</button><button type="button" onClick={() => setEditing(null)}>Retour</button></form>}</article>)}</div> : <div className={styles.empty}><CalendarDays size={22} /><strong>{filter ? "Aucun rendez-vous trouvé" : "Aucun rendez-vous à venir"}</strong><p>{filter ? "Essayez un autre nom ou NPI." : "Les rendez-vous enregistrés pour votre établissement apparaîtront ici."}</p></div>}
        {(data.secretaryAppointments?.length || 0) >= 200 && <p className={styles.note}>Les 200 premiers rendez-vous de la période sont affichés.</p>}
        </> : <><div className={styles.title}><div><p className={styles.eyebrow}>VOTRE ESPACE</p><h2>Les informations essentielles, au même endroit.</h2><p>Consultez les messages reçus et gérez les notifications de cet appareil.</p></div><span className={styles.icon}><Stethoscope size={21} /></span></div><button className={styles.primary} onClick={() => setSection("notifications")}>Voir mes notifications <ChevronRight size={17} /></button></>}
      </section><aside className={styles.side}><div className={styles.card}><Bell size={21} className={styles.accent} /><h2>Notifications</h2><p>{unread ? `${unread} message${unread > 1 ? "s" : ""} non lu${unread > 1 ? "s" : ""}.` : "Vous êtes à jour."}</p><button className={styles.link} onClick={() => setSection("notifications")}>Ouvrir les notifications <ChevronRight size={16} /></button></div><div className={styles.privacy} data-rise="right"><ShieldCheck size={21} /><div><strong>Accès adapté à votre rôle</strong><p>{secretary ? "L’agenda affiche uniquement les informations nécessaires à l’accueil. Les dossiers, ordonnances et motifs médicaux restent inaccessibles." : nurse ? "Vous pouvez consulter les dossiers autorisés de votre établissement en lecture seule et enregistrer les prises en charge." : "Ce compte permet la connexion et les notifications uniquement. Il ne donne pas accès aux dossiers ni aux fonctions médicales."}</p></div></div></aside></div> : section === "admissions" && (secretary || nurse) ? <AdmissionPanel data={data} act={act} nurse={nurse} /> : <section className={styles.card}><div className={styles.title}><div><p className={styles.eyebrow}>MESSAGES PERSONNELS</p><h2>Notifications</h2><p>Retrouvez les messages envoyés à votre compte.</p></div>{unread > 0 && <button disabled={busy} className={styles.link} onClick={() => { void perform("markAllNotifications"); }}>Tout marquer comme lu</button>}</div><PushNotificationControls />{data.notifications.length ? <div className={styles.list} data-rise>{data.notifications.map((item) => <article className={styles.notice} key={item.id}><span className={styles.icon}><Bell size={17} /></span><div><strong>{item.title}</strong><p>{item.message}</p><small>{date(item.createdAt)}{!item.isRead && " · Non lue"}</small></div>{!item.isRead && <button disabled={busy} onClick={() => { void perform("markNotification", { id: item.id }); }}><Check size={15} /> Marquer comme lue</button>}</article>)}</div> : <div className={styles.empty}><Bell size={22} /><strong>Aucune notification pour le moment</strong><p>Les prochains messages apparaîtront ici.</p></div>}</section>}
    </main>
  </div>;
}
