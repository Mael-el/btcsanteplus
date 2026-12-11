"use client";

import { sessionHeaders } from "@/lib/session-client";
import Link from "next/link";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { copyToClipboard } from "@/lib/clipboard";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Clock3,
  ClipboardList,
  Copy,
  Download,
  Droplets,
  Eye,
  EyeOff,
  FileHeart,
  FileText,
  Heart,
  HeartPulse,
  Hospital,
  Info,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Pill,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Stethoscope,
  Syringe,
  Trash2,
  Upload,
  User,
  UserRound,
  Volume2,
  WifiOff,
} from "lucide-react";
import { PrivacyCenter } from "@/components/privacy-center";
import { InstallAppButton } from "@/components/pwa";
import { ThemeMenuSwitch } from "@/components/theme-toggle";
import {
  Avatar,
  DateTile,
  DocumentPreviewModal,
  EmptyState,
  Modal,
  PageHeading,
  SectionHeading,
  StatusBadge,
  firstName,
  hospitalSelectOptions,
  hour,
  longDate,
  shortDate,
  type ScreenProps,
} from "@/components/shared";
import { SearchableSelect } from "@/components/searchable-select";
import patientStyles from "./patient-home.module.css";
import { passwordProblem } from "@/lib/passwords";

const BLOOD_GROUPS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"];

export function PatientPage({ page, ...props }: ScreenProps & { page: string }) {
  const dossierPages = ["records", "prescriptions", "results", "history"];
  if (dossierPages.includes(page)) {
    const tabs = [["records", "Dossier"], ["prescriptions", "Ordonnances"], ["results", "Résultats"], ["history", "Historique"]];
    return <div>
      <nav className={patientStyles.dossierNav} aria-label="Rubriques du dossier médical">
        {tabs.map(([id, label]) => <button type="button" key={id} className={page === id ? patientStyles.dossierActive : ""} aria-current={page === id ? "page" : undefined} onClick={() => props.go(id)}>{label}</button>)}
      </nav>
      {page === "records" ? <PatientRecords {...props} /> : page === "prescriptions" ? <PatientPrescriptions {...props} /> : page === "results" ? <PatientResults {...props} /> : <PatientHistory {...props} />}
    </div>;
  }
  if (page === "profile") return <PatientProfile {...props} />;
  if (page === "appointments") return <PatientAppointments {...props} />;
  if (page === "settings") return <PatientSettings {...props} />;
  if (page === "privacy") return <PrivacyCenter {...props} />;
  return <PatientOverview {...props} />;
}

/* ------------------------------------------------------------------ */
/* Carte d'identité et QR code BTCsanté+                                 */
/* ------------------------------------------------------------------ */

function IdentityCard({ data, toast }: Pick<ScreenProps, "data" | "toast">) {
  const download = () => {
    const svg = document.getElementById("patient-identity-qr");
    if (!svg) return;
    const source = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `btcsante-plus-qr-${data.user.npi || "patient"}.svg`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast("Votre QR code a été téléchargé.");
  };

  return (
    <div className="card identity-card">
      <div className="identity-top">
        <div className="identity-small-icon"><ShieldCheck size={18} /></div>
        <span>IDENTITÉ BTCsanté+</span>
        <BadgeCheck size={19} className="identity-check" />
      </div>
      <div className="qr-frame">
        <QRCodeSVG
          id="patient-identity-qr"
          value={`SANTEPLUS:${data.user.npi || data.user.id}`}
          size={144}
          level="H"
          bgColor="#ffffff"
          fgColor="#0d3d31"
          marginSize={1}
        />
      </div>
      <h3>{data.user.fullName}</h3>
      <p>Identifiant BTCsanté+ vérifié · Sécurisé</p>
      <div className="npi-box">
        <span>ID BTCsanté+</span>
        <strong>{data.user.npi || "En attente"}</strong>
        <button
          onClick={() => {
            copyToClipboard(data.user.npi || "").then((ok) => {
              if (ok) toast("NPI copié dans le presse-papiers.");
            });
          }}
          aria-label="Copier le NPI"
        >
          <Copy size={14} />
        </button>
      </div>
      <div className="identity-grid">
        <div><span>GROUPE SANGUIN</span><strong>{data.user.bloodGroup || "—"}</strong></div>
        <div><span>VILLE</span><strong>{data.user.city || "—"}</strong></div>
      </div>
      <button className="btn btn-primary btn-sm btn-full" onClick={download}>
        <Download size={14} /> Télécharger mon QR code
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modal de réservation de rendez-vous                                */
/* ------------------------------------------------------------------ */

function BookingModal({ open, onClose, data, act, go }: { open: boolean; onClose: () => void } & Pick<ScreenProps, "data" | "act" | "go">) {
  const [hospitalId, setHospitalId] = useState(String(data.hospitals.find((hospital) => hospital.isActive)?.id || ""));
  const availableDoctors = data.doctors.filter((item) => item.hospitalId === Number(hospitalId) && item.status === "actif");
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("09:00");
  const [reason, setReason] = useState("");
  const [type, setType] = useState("Consultation");
  const [careConsent, setCareConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setDoctorId(String(availableDoctors[0]?.id || ""));
      setDate("");
      setReason("");
      setCareConsent(false);
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await act("bookAppointment", {
        hospitalId: Number(hospitalId),
        doctorId: Number(doctorId),
        scheduledAt: new Date(`${date}T${time}:00`).toISOString(),
        reason,
        type,
        careConsent,
      });
      onClose();
    } catch {
      /* feedback fourni par act */
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Prendre rendez-vous" subtitle="Choisissez le professionnel et le créneau qui vous conviennent." size="medium">
      <form className="form-stack" onSubmit={submit}>
        <label className="field">
          <span>Établissement de santé *</span>
          <SearchableSelect
            value={hospitalId}
            onChange={(id) => {
              setHospitalId(id);
              setDoctorId(String(data.doctors.find((doctor) => doctor.hospitalId === Number(id))?.id || ""));
            }}
            options={hospitalSelectOptions(data, true)}
          />
        </label>
        <div className="form-grid">
          <label className="field">
            <span>Médecin du réseau *</span>
            <select value={doctorId} onChange={(event) => setDoctorId(event.target.value)} required>
              {availableDoctors.length ? (
                availableDoctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>{doctor.name} · {doctor.specialty}</option>
                ))
              ) : (
                <option value="">Aucun praticien disponible dans cet établissement</option>
              )}
            </select>
          </label>
          <label className="field">
            <span>Type de prestation</span>
            <select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="Consultation">Consultation générale</option>
              <option value="Suivi">Consultation de suivi</option>
              <option value="Urgence relative">Urgence relative</option>
              <option value="Examen">Examen médical</option>
            </select>
          </label>
        </div>
        {!availableDoctors.length && (
          <div className="form-info">
            Les médecins cartographiés ne disposent pas encore d’un agenda BTCsanté+ vérifié. Seuls les praticiens inscrits dans le réseau peuvent recevoir une réservation.
            <Link href="/annuaire" className="text-link" onClick={onClose}>Consulter les établissements et cabinets référencés</Link>
          </div>
        )}
        <p className="form-help">Les horaires du praticien ne sont pas synchronisés en temps réel. En cas de doute, contactez l’établissement.</p>
        <div className="form-grid">
          <label className="field">
            <span>Date souhaitée *</span>
            <input type="date" value={date} min={data.serverTime.slice(0, 10)} onChange={(event) => setDate(event.target.value)} required />
          </label>
          <label className="field">
            <span>Heure *</span>
            <input type="time" value={time} onChange={(event) => setTime(event.target.value)} required />
          </label>
        </div>
        <label className="field">
          <span>Motif de la consultation</span>
          <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Ex. Douleurs articulaires, contrôle de tension..." />
        </label>
        <label className="privacy-checkbox">
          <input type="checkbox" checked={careConsent} onChange={(event) => setCareConsent(event.target.checked)} required />
          <span>J’autorise expressément le médecin sélectionné à consulter mon dossier médical BTCsanté+ pour la préparation et la réalisation de cette consultation.</span>
        </label>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" disabled={saving || !doctorId || !date}>
            {saving ? "Confirmation en cours..." : "Confirmer le rendez-vous"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Modal de reprogrammation                                           */
/* ------------------------------------------------------------------ */

function RescheduleModal({ id, onClose, data, act }: { id: number | null; onClose: () => void; data: ScreenProps["data"]; act: ScreenProps["act"] }) {
  const appointment = data.appointments.find((item) => item.id === id);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("09:00");
  const [saving, setSaving] = useState(false);
  const [prevId, setPrevId] = useState(id);

  if (id !== prevId) {
    setPrevId(id);
    setDate("");
    setTime("09:00");
  }

  const doctor = appointment ? data.doctors.find((item) => item.id === appointment.doctorId) : undefined;
  const hospital = appointment ? data.hospitals.find((item) => item.id === appointment.hospitalId) : undefined;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!appointment) return;
    setSaving(true);
    try {
      await act("rescheduleAppointment", { id: appointment.id, scheduledAt: new Date(`${date}T${time}:00`).toISOString() });
      onClose();
    } catch {
      /* feedback fourni par act */
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={Boolean(id)} onClose={onClose} title="Déplacer le rendez-vous" subtitle={doctor ? `${doctor.name} · ${hospital?.shortName || "Établissement"}` : undefined} size="small">
      <form className="form-stack" onSubmit={submit}>
        <div className="form-info">
          <Clock3 size={16} />
          <span>Rendez-vous actuel : {appointment ? longDate(appointment.scheduledAt) : ""} à {appointment ? hour(appointment.scheduledAt) : ""}.</span>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>Nouvelle date *</span>
            <input type="date" value={date} min={data.serverTime.slice(0, 10)} onChange={(event) => setDate(event.target.value)} required />
          </label>
          <label className="field">
            <span>Nouvelle heure *</span>
            <input type="time" value={time} onChange={(event) => setTime(event.target.value)} required />
          </label>
        </div>
        <p className="form-help">Le médecin et l’établissement sont notifiés automatiquement de votre changement de date.</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Fermer</button>
          <button className="btn btn-primary" disabled={saving || !date}>
            {saving ? "Enregistrement..." : "Confirmer le déplacement"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Tableau de bord (Overview)                                      */
/* ------------------------------------------------------------------ */

function PatientOverview(props: ScreenProps) {
  const { data, go, openEmergency } = props;
  const [booking, setBooking] = useState(false);
  const now = new Date(data.serverTime).getTime();
  const upcoming = [...data.appointments]
    .filter((item) => item.status === "confirmé" && new Date(item.scheduledAt).getTime() > now)
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const next = upcoming[0];
  const doctor = next ? data.doctors.find((item) => item.id === next.doctorId) : undefined;
  const hospital = next ? data.hospitals.find((item) => item.id === next.hospitalId) : undefined;
  const updates = [
    ...data.records.map((record) => ({ key: `record-${record.id}`, title: record.title, date: record.recordedAt, kind: "Dossier médical", page: "records" })),
    ...data.prescriptions.map((item) => ({ key: `prescription-${item.id}`, title: "Ordonnance", date: item.createdAt, kind: "Prescription", page: "prescriptions" })),
    ...data.documents.map((item) => ({ key: `document-${item.id}`, title: item.title, date: item.createdAt, kind: "Document", page: "results" })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 3);
  const docsAndScripts = data.prescriptions.length + data.documents.length;
  const pendingConsentRequests = (data.consentRequests || []).filter((item) => item.status === "en attente" && !item.revokedAt).length;

  return <div className={patientStyles.home}>
    <header className={patientStyles.welcome} data-rise>
      <div><p className={patientStyles.eyebrow}>MON ESPACE SANTÉ</p><h1>Bonjour, {firstName(data.user.fullName)}.</h1><p>Tout votre suivi médical, clair et accessible en un clic.</p></div>
      <span><CalendarDays size={16} /> {longDate(new Date(data.serverTime))}</span>
    </header>
    {pendingConsentRequests > 0 && (
      <div className="stock-warning" role="status" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <span><ShieldCheck size={18} style={{ verticalAlign: "text-bottom", marginRight: 6 }} /><strong>{pendingConsentRequests} demande{pendingConsentRequests > 1 ? "s" : ""} d’accès à votre dossier</strong> {pendingConsentRequests > 1 ? "attendent" : "attend"} votre décision.</span>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => go("privacy")}>Décider maintenant <ArrowRight size={14} /></button>
      </div>
    )}
    <div className={patientStyles.summaryStrip}>
      <button type="button" className={patientStyles.summaryTile} onClick={() => go("appointments")}>
        <span><CalendarDays size={20} /></span>
        <div><strong>{upcoming.length}</strong><span>Rendez-vous à venir</span></div>
      </button>
      <button type="button" className={patientStyles.summaryTile} onClick={() => go("records")}>
        <span><FileHeart size={20} /></span>
        <div><strong>{docsAndScripts}</strong><span>Ordonnances & docs</span></div>
      </button>
      <button type="button" className={`${patientStyles.summaryTile} ${pendingConsentRequests > 0 ? patientStyles.summaryTileAlert : ""}`} onClick={() => go("privacy")}>
        <span><ShieldCheck size={20} /></span>
        <div><strong>{pendingConsentRequests}</strong><span>Demande{pendingConsentRequests > 1 ? "s" : ""} d’accès</span></div>
      </button>
    </div>
    <div className={patientStyles.layout}>
      <div className={patientStyles.column}>
        <section className={patientStyles.appointmentCard} aria-labelledby="patient-next-appointment" data-rise>
          <div className={patientStyles.cardHead}><div className={patientStyles.icon}><CalendarDays size={20} /></div><span>VOTRE SUIVI</span></div>
          <h2 id="patient-next-appointment">Prochain rendez-vous</h2>
          {next ? <div className={patientStyles.appointmentDetails}>
            <div><strong>{longDate(next.scheduledAt)}</strong><span><Clock3 size={15} /> {hour(next.scheduledAt)}</span></div>
            <p>{doctor?.name || "Médecin"}{hospital?.shortName ? ` · ${hospital.shortName}` : ""}</p>
            <StatusBadge status={next.status} />
          </div> : <p className={patientStyles.empty}>Vous n’avez pas de rendez-vous à venir.</p>}
          <div className={patientStyles.actions}><button type="button" className={patientStyles.primary} onClick={() => setBooking(true)}><Plus size={16} /> Prendre rendez-vous</button><button type="button" className={patientStyles.lightLink} onClick={() => go("appointments")}>Voir mes rendez-vous <ArrowRight size={16} /></button></div>
        </section>
        <section className={patientStyles.card} aria-labelledby="patient-recent" data-rise>
          <div className={patientStyles.sectionHead}><div><p className={patientStyles.eyebrow}>MON DOSSIER</p><h2 id="patient-recent">Activité récente</h2><p>Les dernières informations enregistrées dans votre dossier.</p></div><button type="button" onClick={() => go("records")}>Voir le dossier <ArrowRight size={15} /></button></div>
          {updates.length ? <div className={patientStyles.updates}>{updates.map((item) => <button className={patientStyles.update} type="button" key={item.key} onClick={() => go(item.page)}><span className={patientStyles.updateIcon}><FileHeart size={18} /></span><span><strong>{item.title}</strong><small>{item.kind} · {shortDate(item.date)}</small></span><ChevronRight size={17} /></button>)}</div> : <div className={patientStyles.emptyBox}><FileHeart size={22} /><div><strong>Votre dossier est encore vide</strong><p>Vos informations de santé apparaîtront ici lorsqu’elles seront enregistrées.</p></div></div>}
        </section>
      </div>
      <div className={patientStyles.column}>
        <section className={patientStyles.card} aria-labelledby="patient-shortcuts" data-rise="right">
          <p className={patientStyles.eyebrow}>ACCÈS RAPIDE</p><h2 id="patient-shortcuts">Mon dossier médical</h2><p className={patientStyles.muted}>Retrouvez vos documents et votre suivi au même endroit.</p>
          <div className={patientStyles.shortcuts}>
            <button type="button" onClick={() => go("prescriptions")}><span><Pill size={19} /> Ordonnances</span><ChevronRight size={16} /></button>
            <button type="button" onClick={() => go("results")}><span><Activity size={19} /> Résultats et documents</span><ChevronRight size={16} /></button>
            <button type="button" onClick={() => go("history")}><span><ClipboardList size={19} /> Historique des soins</span><ChevronRight size={16} /></button>
          </div>
        </section>
        <section className={patientStyles.privacyCard} data-rise="right"><ShieldCheck size={20} /><div><h2>Vous gardez le contrôle</h2><p>Consultez les autorisations de partage de votre dossier.</p><button type="button" onClick={() => go("privacy")}>Confidentialité et droits <ArrowRight size={15} /></button></div></section>
        <button type="button" className={patientStyles.emergency} onClick={openEmergency}><HeartPulse size={19} /><span><strong>Besoin d’une aide urgente ?</strong><small>Voir les numéros d’urgence</small></span><ChevronRight size={16} /></button>
      </div>
    </div>
    <BookingModal open={booking} onClose={() => setBooking(false)} data={data} act={props.act} go={go} />
  </div>;
}

/* ------------------------------------------------------------------ */
/* 2. Profil personnel                                                */
/* ------------------------------------------------------------------ */

function PatientProfile({ data, act, toast }: ScreenProps) {
  const [form, setForm] = useState({
    fullName: data.user.fullName,
    email: data.user.email,
    phone: data.user.phone || "",
    city: data.user.city || "",
    bloodGroup: data.user.bloodGroup || "",
    birthDate: data.user.birthDate || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (form.fullName.trim().length < 2) {
      setError("Le nom complet doit comporter au moins 2 caractères.");
      return;
    }
    if (!/^\+?[0-9 .()-]{8,40}$/.test(form.phone.trim())) {
      setError("Le numéro de téléphone est invalide (8 chiffres minimum).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
      setError("L'adresse email est invalide.");
      return;
    }
    setSaving(true);
    try {
      await act("updateProfile", {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        bloodGroup: form.bloodGroup || null,
        birthDate: form.birthDate || null,
      });
      setSuccess("Vos informations personnelles ont été mises à jour avec succès.");
      toast("Profil mis à jour.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de mettre à jour le profil.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeading
        eyebrow="MON COMPTE"
        title="Profil personnel"
        subtitle="Consultez et mettez à jour vos informations personnelles et coordonnées de santé."
      />

      <div className="profile-overview-card" data-rise>
        <div className="profile-overview-left">
          <Avatar name={form.fullName} size={70} />
          <div className="profile-overview-meta">
            <h2>{form.fullName}</h2>
            <p>Identifiant BTCsanté+ : <strong>{data.user.npi || "En attente"}</strong></p>
            <div className="profile-badges">
              <span className="profile-badge-pill"><ShieldCheck size={13} /> Compte actif</span>
              <span className="profile-badge-pill"><Droplets size={13} /> Groupe {form.bloodGroup || "non renseigné"}</span>
              <span className="profile-badge-pill"><MapPin size={13} /> {form.city || "Bénin"}</span>
            </div>
          </div>
        </div>
        <div className="profile-overview-right">
          <a className="btn btn-white btn-sm" href="/api/export?type=dossier">
            <Download size={15} /> Exporter mon dossier complet
          </a>
        </div>
      </div>

      <div className="profile-layout-grid">
        <div className="card card-pad">
          <SectionHeading
            title="Modifier mes coordonnées"
            subtitle="Ces informations permettent aux soignants de vous contacter et de sécuriser votre prise en charge."
          />
          {error && <div className="form-error" role="alert">{error}</div>}
          {success && <div className="form-info" role="status"><CheckCircle2 size={16} />{success}</div>}
          <form className="form-stack" onSubmit={submit}>
            <div className="form-grid">
              <label className="field">
                <span>Nom complet *</span>
                <input
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="Prénom et nom"
                  required
                />
              </label>
              <label className="field">
                <span>Numéro de téléphone *</span>
                <div className="input-icon">
                  <Phone size={16} />
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+229 97 00 00 00"
                    required
                  />
                </div>
              </label>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Adresse email *</span>
                <div className="input-icon">
                  <Mail size={16} />
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="vous@exemple.bj"
                    required
                  />
                </div>
              </label>
              <label className="field">
                <span>Ville de résidence</span>
                <div className="input-icon">
                  <MapPin size={16} />
                  <input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Cotonou"
                  />
                </div>
              </label>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Groupe sanguin</span>
                <select
                  value={form.bloodGroup}
                  onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                >
                  <option value="">Non renseigné</option>
                  {BLOOD_GROUPS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Date de naissance</span>
                <input
                  type="date"
                  value={form.birthDate}
                  onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                  max={new Date().toISOString().slice(0, 10)}
                />
              </label>
            </div>
            <div className="form-info">
              <ShieldCheck size={16} />
              <span>Des mesures de protection et des autorisations de soins sont prévues. La conformité juridique reste à vérifier.</span>
            </div>
            <button className="btn btn-primary" disabled={saving}>
              {saving ? "Enregistrement en cours..." : "Enregistrer les modifications"}
            </button>
          </form>
        </div>

        <div className="profile-side-column">
          <IdentityCard data={data} toast={toast} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Rendez-vous                                                     */
/* ------------------------------------------------------------------ */

function PatientAppointments(props: ScreenProps) {
  const { data, act, search } = props;
  const [booking, setBooking] = useState(false);
  const [rescheduling, setRescheduling] = useState<number | null>(null);
  const [tab, setTab] = useState("avenir");

  const appointments = [...data.appointments]
    .filter((item) => {
      const matchSearch =
        !search ||
        `${item.reason} ${data.doctors.find((doctor) => doctor.id === item.doctorId)?.name}`.toLowerCase().includes(search.toLowerCase());
      if (!matchSearch) return false;
      if (tab === "tous") return true;
      if (tab === "avenir") return item.status === "confirmé" && new Date(item.scheduledAt) > new Date();
      return item.status !== "confirmé" || new Date(item.scheduledAt) <= new Date();
    })
    .sort((a, b) => (tab === "avenir" ? new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime() : new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime()));

  return (
    <div>
      <PageHeading
        eyebrow="MON AGENDA"
        title="Mes rendez-vous"
        subtitle="Retrouvez vos consultations et planifiez votre prochaine visite."
        action={
          <button className="btn btn-primary" onClick={() => setBooking(true)}>
            <Plus size={18} /> Prendre rendez-vous
          </button>
        }
      />

      <section className="card card-pad">
        <div className="section-heading">
          <div>
            <h2>Mes consultations</h2>
            <p>{appointments.length} rendez-vous affiché{appointments.length > 1 ? "s" : ""}</p>
          </div>
        </div>
        <div className="tabs">
          {[
            ["avenir", "À venir"],
            ["historique", "Historique"],
            ["tous", "Tous"],
          ].map(([key, label]) => (
            <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </div>

        <div className="appointment-list">
          {appointments.length ? (
            appointments.map((appointment) => {
              const doctor = data.doctors.find((item) => item.id === appointment.doctorId);
              const hospital = data.hospitals.find((item) => item.id === appointment.hospitalId);
              const isFuture = appointment.status === "confirmé" && new Date(appointment.scheduledAt) > new Date();

              return (
                <div className="appointment-detail-row" key={appointment.id}>
                  <DateTile value={appointment.scheduledAt} />
                  <div className="appointment-detail-main">
                    <div className="appointment-detail-head">
                      <h3>{doctor?.name || "Médecin"}</h3>
                      <StatusBadge status={appointment.status} />
                    </div>
                    <p>{doctor?.specialty || appointment.type} · {appointment.reason}</p>
                    <div className="appointment-meta">
                      <span><MapPin size={14} />{hospital?.shortName || "Établissement"}</span>
                      <span><Clock3 size={14} />{hour(appointment.scheduledAt)}</span>
                    </div>
                  </div>

                  {isFuture && (
                    <div className="appointment-actions">
                      <button className="btn btn-soft btn-sm" onClick={() => setRescheduling(appointment.id)}>
                        Déplacer
                      </button>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={async () => {
                          if (window.confirm("Êtes-vous sûr(e) de vouloir annuler ce rendez-vous ?")) {
                            try {
                              await act("cancelAppointment", { id: appointment.id });
                            } catch {
                              /* retour fourni par act */
                            }
                          }
                        }}
                      >
                        Annuler
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <EmptyState
              icon={CalendarDays}
              title="Aucun rendez-vous ici"
              description="Vos prochaines consultations médicales apparaîtront dans cette rubrique."
              action="Prendre rendez-vous"
              onAction={() => setBooking(true)}
            />
          )}
        </div>
      </section>

      <BookingModal open={booking} onClose={() => setBooking(false)} data={data} act={act} go={props.go} />
      <RescheduleModal id={rescheduling} onClose={() => setRescheduling(null)} data={data} act={act} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Dossier médical                                                 */
/* ------------------------------------------------------------------ */

function PatientUploadModal({ open, onClose, refresh, toast }: { open: boolean; onClose: () => void } & Pick<ScreenProps, "refresh" | "toast">) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("analyse");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) return;
    setSaving(true);
    try {
      const form = new FormData();
      form.append("title", title);
      form.append("category", category);
      form.append("file", file);
      const response = await fetch("/api/documents", { method: "POST", headers: sessionHeaders(), body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Envoi impossible.");
      await refresh();
      toast(result.message || "Document enregistré.");
      setTitle("");
      setFile(null);
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Erreur d’envoi.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Importer un document personnel" subtitle="Vos bilans, résultats papier ou carnets sont chiffrés et stockés dans votre espace.">
      <form className="form-stack" onSubmit={submit}>
        <div className="form-grid">
          <label className="field">
            <span>Titre du document *</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Bilan sanguin, Carnet de vaccination..." minLength={3} required />
          </label>
          <label className="field">
            <span>Catégorie</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="analyse">Analyse / Biologie</option>
              <option value="imagerie">Imagerie médicale</option>
              <option value="autre">Autre document</option>
            </select>
          </label>
        </div>
        <label className="upload-drop">
          <Upload size={24} />
          <strong>{file ? file.name : "Choisir un fichier PDF, PNG ou JPG"}</strong>
          <span>5 Mo maximum · chiffré dès l’envoi</span>
          <input type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" onChange={(e) => setFile(e.target.files?.[0] || null)} required />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" disabled={saving || !file || title.trim().length < 3}>
            {saving ? "Chiffrement & envoi..." : "Enregistrer dans mon dossier"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function AddSelfRecordModal({ open, onClose, act }: { open: boolean; onClose: () => void; act: ScreenProps["act"] }) {
  const [category, setCategory] = useState("auto-suivi");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [details, setDetails] = useState("");
  const [saving, setSaving] = useState(false);

  const presets: Array<[string, string, string]> = [
    ["Tension artérielle", "auto-suivi", "120/80 mmHg"],
    ["Glycémie à jeun", "auto-suivi", "0,95 g/L"],
    ["Poids", "auto-suivi", "68 kg"],
    ["Allergie médicamenteuse", "allergie", "Pénicilline — réaction cutanée"],
    ["Vaccin Fièvre Jaune", "vaccin", "Rappel effectué"],
  ];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await act("addSelfRecord", { category, title, description, details });
      setTitle("");
      setDescription("");
      setDetails("");
      onClose();
    } catch { /* toast géré par act */ } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Ajouter une mesure ou note personnelle" subtitle="Complétez votre suivi (constantes, allergies, vaccins antérieurs)." size="medium">
      <form className="form-stack" onSubmit={submit}>
        <div className="quick-pick-row">
          <span className="quick-pick-label">Modèles rapides :</span>
          <div className="quick-pick-chips">
            {presets.map(([presetTitle, presetCat, presetVal]) => (
              <button
                type="button"
                key={presetTitle}
                className="quick-pick-chip"
                onClick={() => { setCategory(presetCat); setTitle(presetTitle); setDescription(presetVal); }}
              >
                {presetTitle}
              </button>
            ))}
          </div>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>Catégorie *</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="auto-suivi">Auto-suivi (constantes)</option>
              <option value="allergie">Allergie / Intolérance</option>
              <option value="vaccin">Vaccination</option>
              <option value="analyse">Résultat / Mesure</option>
            </select>
          </label>
          <label className="field">
            <span>Intitulé *</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Tension du matin, Allergie..." minLength={3} maxLength={180} required />
          </label>
        </div>
        <label className="field">
          <span>Valeur ou observation *</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Ex. 125/82 mmHg au repos, ou réaction observée..." minLength={2} maxLength={2000} required />
        </label>
        <label className="field">
          <span>Précisions (optionnel)</span>
          <input value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Ex. Mesuré avant repas, brassard gauche..." maxLength={1000} />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" disabled={saving || title.trim().length < 3 || description.trim().length < 2}>
            {saving ? "Enregistrement..." : "Ajouter au dossier"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function PatientRecords({ data, act, refresh, toast }: ScreenProps) {
  const [tab, setTab] = useState("tout");
  const [addNoteOpen, setAddNoteOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<typeof data.documents[number] | null>(null);
  const [deletingDocId, setDeletingDocId] = useState<number | null>(null);

  const tabs = [
    ["tout", "Tous les événements"],
    ["consultation", "Consultations"],
    ["auto-suivi", "Auto-suivi"],
    ["allergie", "Allergies"],
    ["analyse", "Analyses"],
    ["vaccin", "Vaccins"],
    ["documents", "Documents"],
  ];
  const filtered = [...data.records]
    .filter((record) => tab === "tout" || record.category === tab)
    .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());

  const deletePersonalDoc = async (docId: number, title: string) => {
    if (!window.confirm(`Supprimer le document personnel « ${title} » ?`)) return;
    setDeletingDocId(docId);
    try {
      const response = await fetch(`/api/documents/${docId}`, { method: "DELETE", headers: sessionHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Suppression impossible.");
      await refresh();
      toast(result.message || "Document supprimé.");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Erreur de suppression.", "error");
    } finally {
      setDeletingDocId(null);
    }
  };

  return (
    <div>
      <PageHeading
        eyebrow="MON ESPACE PATIENT"
        title="Mon dossier médical"
        subtitle="Toute votre histoire de santé, vos constantes et vos documents réunis au même endroit."
        action={
          <div className="table-actions" style={{ flexWrap: "wrap" }}>
            <button type="button" className="btn btn-soft" onClick={() => setAddNoteOpen(true)}>
              <Plus size={16} /> Ajouter une mesure
            </button>
            <button type="button" className="btn btn-outline" onClick={() => setUploadOpen(true)}>
              <Upload size={16} /> Importer un document
            </button>
            <a className="btn btn-primary" href="/api/export?type=dossier">
              <Download size={17} /> Export PDF
            </a>
          </div>
        }
      />

      <section className="card card-pad">
        <SectionHeading title="Événements et documents" subtitle="Consultez vos informations par catégorie" />
        <div className="tabs scroll-tabs">
          {tabs.map(([key, label]) => (
            <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </div>

        {tab === "documents" ? (
          <div className="record-list">
            {data.documents.length ? (
              data.documents.map((document) => (
                <div className="record-entry" key={document.id}>
                  <div className="record-entry-icon purple"><FileText size={21} /></div>
                  <div className="record-entry-body">
                    <div className="record-entry-top">
                      <span className="type-tag purple">{document.category.toUpperCase()}</span>
                      <span>{shortDate(document.createdAt)}{document.doctorId === null ? " · Document personnel" : ""}</span>
                    </div>
                    <h3>{document.title}</h3>
                    <p>{document.fileName}</p>
                  </div>
                  <div className="row-actions">
                    <button type="button" className="icon-button" onClick={() => setPreviewDoc(document)} aria-label="Aperçu du document">
                      <Eye size={18} />
                    </button>
                    <a className="icon-button" href={`/api/documents/${document.id}`} aria-label="Télécharger le document">
                      <Download size={18} />
                    </a>
                    {document.doctorId === null && (
                      <button
                        type="button"
                        className="icon-button"
                        disabled={deletingDocId === document.id}
                        onClick={() => deletePersonalDoc(document.id, document.title)}
                        aria-label="Supprimer ce document personnel"
                      >
                        <Trash2 size={17} />
                      </button>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <EmptyState title="Aucun document à télécharger" description="Importez vos propres analyses ou ordonnances papier pour les conserver en sécurité." action="Importer un document" onAction={() => setUploadOpen(true)} />
            )}
          </div>
        ) : (
          <div className="record-list">
            {filtered.length ? (
              filtered.map((record) => (
                <div className="record-entry" key={record.id}>
                  <div className={`record-entry-icon ${record.category === "vaccin" ? "blue" : record.category === "analyse" ? "purple" : record.category === "allergie" ? "orange" : "mint"}`}>
                    {record.category === "vaccin" ? <Syringe size={21} /> : record.category === "analyse" ? <Activity size={21} /> : record.category === "allergie" ? <AlertCircle size={21} /> : <Stethoscope size={21} />}
                  </div>
                  <div className="record-entry-body">
                    <div className="record-entry-top">
                      <span className={`type-tag ${record.category === "vaccin" ? "blue" : record.category === "analyse" ? "purple" : record.category === "allergie" ? "orange" : "mint"}`}>
                        {record.category.toUpperCase()}
                      </span>
                      <span>{shortDate(record.recordedAt)}{(record.revision || 1) > 1 ? ` · Révision #${record.revision}` : ""}</span>
                    </div>
                    <h3>{record.title}</h3>
                    <p>{record.description}</p>
                    {record.details && <small>{record.details}</small>}
                  </div>
                  <CheckCircle2 size={18} className="record-check" />
                </div>
              ))
            ) : (
              <EmptyState title="Aucune donnée dans cette catégorie" action="Ajouter une mesure" onAction={() => setAddNoteOpen(true)} />
            )}
          </div>
        )}
      </section>

      <div className="record-security-note">
        <ShieldCheck size={19} />
        <span>Vos notes personnelles restent sous votre contrôle. Gérez les partages dans « Confidentialité & droits ».</span>
      </div>

      <AddSelfRecordModal open={addNoteOpen} onClose={() => setAddNoteOpen(false)} act={act} />
      <PatientUploadModal open={uploadOpen} onClose={() => setUploadOpen(false)} refresh={refresh} toast={toast} />
      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Ordonnances                                                     */
/* ------------------------------------------------------------------ */

function PatientPrescriptions({ data, go }: ScreenProps) {
  const [search, setSearch] = useState("");
  const prescriptions = [...data.prescriptions]
    .filter((script) => {
      if (!search) return true;
      const s = search.toLowerCase();
      const doctor = data.doctors.find((d) => d.id === script.doctorId);
      return (
        script.diagnosis.toLowerCase().includes(s) ||
        (doctor?.name || "").toLowerCase().includes(s) ||
        script.medications.some((m) => m.name.toLowerCase().includes(s))
      );
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div>
      <PageHeading
        eyebrow="MES TRAITEMENTS"
        title="Mes ordonnances"
        subtitle="Consultez les ordonnances enregistrées et téléchargez-les en PDF."
        action={
          <div className="search-field">
            <Search size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher médicament ou médecin..."
            />
          </div>
        }
      />

      <section className="card card-pad">
        <SectionHeading
          title="Historique des ordonnances"
          subtitle={`${prescriptions.length} ordonnance(s) disponible(s)`}
        />
        {prescriptions.length ? (
          <div className="prescription-meds-list">
            {prescriptions.map((script) => {
              const doctor = data.doctors.find((d) => d.id === script.doctorId);
              const hospital = data.hospitals.find((h) => h.id === script.hospitalId);
              return (
                <article className="prescription-full-card" key={script.id}>
                  <div className="prescription-card-head">
                    <div>
                      <span className="type-tag orange">ORDONNANCE #{script.id}</span>
                      <h3>{script.diagnosis}</h3>
                      <p>Prescrite par le {doctor?.name || "Médecin"} · {doctor?.specialty || "Médecine générale"} ({hospital?.shortName || "Établissement"})</p>
                    </div>
                    <a
                      className="btn btn-outline btn-sm"
                      href={`/api/export?type=prescription&id=${script.id}`}
                      download
                    >
                      <Download size={15} /> Télécharger en PDF
                    </a>
                  </div>

                  <div className="prescription-meds-list">
                    {script.medications.map((med, index) => (
                      <div className="prescription-med-row" key={index}>
                        <div className="prescription-med-info">
                          <strong>{med.name} — {med.dosage}</strong>
                          <span>Posologie : {med.frequency}</span>
                        </div>
                        <span className="prescription-med-duration">{med.duration}</span>
                      </div>
                    ))}
                  </div>

                  {script.notes && (
                    <div className="form-info">
                      <Info size={16} />
                      <span><strong>Recommandations du praticien :</strong> {script.notes}</span>
                    </div>
                  )}

                  <div className="prescription-card-foot">
                    <span>Délivrée le {longDate(script.createdAt)}</span>
                    <span className="muted-small">Ordonnance enregistrée sur BTCsanté+</span>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={Pill}
            title="Aucune ordonnance"
            description="Vos ordonnances émises lors de vos consultations médicales apparaîtront ici."
            action="Prendre rendez-vous"
            onAction={() => go("appointments")}
          />
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Résultats d'examens                                             */
/* ------------------------------------------------------------------ */

function PatientResults({ data, go, refresh, toast }: ScreenProps) {
  const [tab, setTab] = useState("tous");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<typeof data.documents[number] | null>(null);

  const allResults = useMemo(() => {
    const fromDocs = data.documents.map((d) => ({
      id: `doc-${d.id}`,
      document: d,
      title: d.title,
      category: d.category,
      fileName: d.fileName,
      mimeType: d.mimeType,
      date: d.createdAt,
      doctor: d.doctorId ? (data.doctors.find((doc) => doc.id === d.doctorId)?.name || "Laboratoire / Praticien") : "Document importé par vous",
      isFile: true,
      description: d.doctorId ? "Document transmis par le soignant." : "Document personnel chiffré.",
    }));
    const fromRecords = data.records
      .filter((r) => r.category === "analyse" || r.category === "imagerie")
      .map((r) => ({
        id: `rec-${r.id}`,
        document: null,
        title: r.title,
        category: r.category,
        fileName: r.details || "Rapport clinique",
        mimeType: "text/plain",
        date: r.recordedAt,
        doctor: r.hospitalId ? "Service médical hospitalier" : "Mesure personnelle",
        isFile: false,
        description: r.description,
      }));
    return [...fromDocs, ...fromRecords].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }, [data.documents, data.records, data.doctors]);

  const filtered = allResults.filter((r) => {
    if (tab === "tous") return true;
    if (tab === "biologie") return r.category === "analyse";
    if (tab === "imagerie") return r.category === "imagerie";
    return true;
  });

  return (
    <div>
      <PageHeading
        eyebrow="EXAMENS & ANALYSES"
        title="Résultats d'examens"
        subtitle="Consultez, prévisualisez et importez vos analyses de laboratoire, radiographies et comptes-rendus."
        action={
          <div className="table-actions" style={{ flexWrap: "wrap" }}>
            <button type="button" className="btn btn-soft" onClick={() => setUploadOpen(true)}>
              <Upload size={16} /> Importer un résultat
            </button>
            <a className="btn btn-outline" href="/api/export?type=dossier">
              <Download size={16} /> Exporter le dossier
            </a>
          </div>
        }
      />

      <div className="tabs">
        {[
          ["tous", "Tous les résultats"],
          ["biologie", "Biologie médicale"],
          ["imagerie", "Imagerie médicale"],
        ].map(([key, label]) => (
          <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      <section className="card card-pad">
        <SectionHeading
          title="Documents et comptes-rendus"
          subtitle={`${filtered.length} résultat(s) disponible(s)`}
        />
        {filtered.length ? (
          <div className="results-grid">
            {filtered.map((item) => (
              <div className="result-card" key={item.id}>
                <div className="result-card-top">
                  <div className={`list-icon ${item.category === "imagerie" ? "blue" : "purple"}`}>
                    <Activity size={20} />
                  </div>
                  <div className="result-card-copy">
                    <span className="type-tag purple">{item.category.toUpperCase()}</span>
                    <h3>{item.title}</h3>
                    <p>{item.doctor}</p>
                  </div>
                </div>

                <div className="result-card-meta">
                  <span>{shortDate(item.date)}</span>
                  <span>{item.fileName}</span>
                </div>

                {item.isFile && item.document ? (
                  <div className="table-actions" style={{ flexWrap: "wrap" }}>
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => setPreviewDoc(item.document!)}>
                      <Eye size={15} /> Aperçu
                    </button>
                    <a className="btn btn-primary btn-sm" href={`/api/documents/${item.document.id}`} download>
                      <Download size={15} /> Télécharger
                    </a>
                  </div>
                ) : (
                  <button className="btn btn-soft btn-sm btn-full" onClick={() => go("records")}>
                    <FileHeart size={15} /> Voir dans le dossier
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Activity}
            title="Aucun résultat d'examen"
            description="Les résultats d'analyses et comptes-rendus publiés par vos soignants ou importés par vous apparaîtront ici."
            action="Importer un résultat"
            onAction={() => setUploadOpen(true)}
          />
        )}
      </section>
      <PatientUploadModal open={uploadOpen} onClose={() => setUploadOpen(false)} refresh={refresh} toast={toast} />
      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 7. Historique & Suivi médical                                      */
/* ------------------------------------------------------------------ */

function PatientHistory({ data }: ScreenProps) {
  const [filter, setFilter] = useState("tout");

  const timeline = useMemo(() => {
    type Event = {
      id: string;
      date: string;
      category: "soin" | "rdv" | "prescription" | "examen" | "consentement" | "securite";
      title: string;
      desc: string;
      meta?: string;
    };
    const events: Event[] = [];

    data.records.forEach((r) => {
      events.push({
        id: `rec-${r.id}`,
        date: r.recordedAt,
        category: r.category === "analyse" || r.category === "imagerie" ? "examen" : "soin",
        title: r.title,
        desc: r.description,
        meta: r.details || undefined,
      });
    });

    data.appointments.forEach((a) => {
      const doc = data.doctors.find((d) => d.id === a.doctorId);
      const hosp = data.hospitals.find((h) => h.id === a.hospitalId);
      events.push({
        id: `apt-${a.id}`,
        date: a.scheduledAt,
        category: "rdv",
        title: `Rendez-vous ${a.status} : ${a.reason}`,
        desc: `Consultation avec le ${doc?.name || "Médecin"} à ${hosp?.shortName || "l'établissement"}.`,
        meta: `Statut : ${a.status}`,
      });
    });

    data.prescriptions.forEach((p) => {
      const doc = data.doctors.find((d) => d.id === p.doctorId);
      events.push({
        id: `pres-${p.id}`,
        date: p.createdAt,
        category: "prescription",
        title: `Ordonnance : ${p.diagnosis}`,
        desc: `${p.medications.length} médicament(s) prescrit(s) par le ${doc?.name || "Médecin"}.`,
        meta: p.medications.map((m) => m.name).join(", "),
      });
    });

    data.documents.forEach((d) => {
      events.push({
        id: `doc-${d.id}`,
        date: d.createdAt,
        category: "examen",
        title: `Document ajouté : ${d.title}`,
        desc: `Fichier ${d.fileName} enregistré dans votre dossier.`,
      });
    });

    data.consents.forEach((c) => {
      events.push({
        id: `con-${c.id}`,
        date: c.createdAt,
        category: "consentement",
        title: c.revokedAt ? "Consentement révoqué" : c.status === "en attente" ? "Demande d’accès en attente" : c.status === "refusé" ? "Demande d’accès refusée" : c.status === "accordé" ? "Consentement de soins accordé" : "Demande d’accès",
        desc: `Finalité : ${c.purpose}. Source : ${c.source}.`,
        meta: c.revokedAt ? `Révoqué le ${shortDate(c.revokedAt)}` : c.status === "accordé" ? `Échéance : ${shortDate(c.expiresAt)}` : c.status === "en attente" ? `Demande valable jusqu’au ${shortDate(c.expiresAt)}` : undefined,
      });
    });

    data.audit.forEach((a) => {
      events.push({
        id: `aud-${a.id}`,
        date: a.createdAt,
        category: "securite",
        title: a.action,
        desc: a.resource,
        meta: a.details || undefined,
      });
    });

    return events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [data]);

  const filtered = timeline.filter((e) => {
    if (filter === "tout") return true;
    if (filter === "soins") return e.category === "soin" || e.category === "rdv";
    if (filter === "prescriptions") return e.category === "prescription" || e.category === "examen";
    if (filter === "securite") return e.category === "securite" || e.category === "consentement";
    return true;
  });

  return (
    <div>
      <PageHeading
        eyebrow="CHRONOLOGIE MÉDICALE"
        title="Historique & Suivi"
        subtitle="Traçabilité chronologique complète de vos consultations, ordonnances, examens et activités de compte."
        action={
          <div className="table-filters">
            <a className="btn btn-outline" href="/api/export?type=dossier">
              <Download size={15} /> Export PDF
            </a>
            <a className="btn btn-outline" href="/api/privacy/export">
              <Download size={15} /> Données JSON
            </a>
          </div>
        }
      />

      <div className="tabs">
        {[
          ["tout", "Toute l'activité"],
          ["soins", "Soins & Rendez-vous"],
          ["prescriptions", "Ordonnances & Examens"],
          ["securite", "Sécurité & Consentements"],
        ].map(([key, label]) => (
          <button key={key} className={filter === key ? "active" : ""} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      <section className="card card-pad">
        <SectionHeading
          title="Fil chronologique"
          subtitle={`${filtered.length} événement(s) répertorié(s)`}
        />
        {filtered.length ? (
          <div className="timeline-container">
            {filtered.map((event) => {
              const icon =
                event.category === "soin" ? <Stethoscope size={13} /> :
                  event.category === "rdv" ? <CalendarDays size={13} /> :
                    event.category === "prescription" ? <Pill size={13} /> :
                      event.category === "examen" ? <Activity size={13} /> :
                        event.category === "consentement" ? <ShieldCheck size={13} /> :
                          <LockKeyhole size={13} />;

              return (
                <div className="timeline-item" key={event.id}>
                  <div className="timeline-dot">{icon}</div>
                  <div className="timeline-card">
                    <div className="timeline-header">
                      <strong>{event.title}</strong>
                      <span>{longDate(event.date)} · {hour(event.date)}</span>
                    </div>
                    <p>{event.desc}</p>
                    {event.meta && <small>{event.meta}</small>}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={Clock}
            title="Aucun historique"
            description="Votre activité médicale et les événements de sécurité s'afficheront chronologiquement ici."
          />
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 13. Paramètres & Sécurité                                          */
/* ------------------------------------------------------------------ */

function PatientSettings({ data, toast, go }: ScreenProps) {
  const router = useRouter();
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwVisible, setPwVisible] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState("");

  const [largeText, setLargeText] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setLargeText(localStorage.getItem("sante_large_text") === "true");
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPwError("");
    setPwSuccess("");
    if (newPw !== confirmPw) {
      setPwError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    const weakness = passwordProblem(newPw, { email: data.user.email, fullName: data.user.fullName });
    if (weakness) {
      setPwError(weakness);
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: sessionHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "changePassword",
          currentPassword: currentPw,
          newPassword: newPw,
          confirmPassword: confirmPw,
        }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error || "Impossible de mettre à jour le mot de passe.");
      setPwSuccess("Votre mot de passe a été modifié avec succès. Vos autres sessions ont été déconnectées.");
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      toast("Mot de passe mis à jour.");
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "Erreur lors du changement de mot de passe.");
    } finally {
      setPwSaving(false);
    }
  };

  const logoutAll = async () => {
    if (!window.confirm("Êtes-vous sûr(e) de vouloir fermer toutes vos sessions sur tous vos appareils ?")) return;
    try {
      await fetch("/api/auth", {
        method: "POST",
        headers: sessionHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ action: "logoutAll" }),
      });
      router.replace("/connexion"); router.refresh();
    } catch {
      toast("Erreur lors de la déconnexion.", "error");
    }
  };

  const toggleLarge = () => {
    const next = !largeText;
    setLargeText(next);
    localStorage.setItem("sante_large_text", String(next));
    document.documentElement.classList.toggle("large-text", next);
    toast(next ? "Grande police activée." : "Taille de police standard activée.");
  };

  const speak = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(
        `Bonjour ${firstName(data.user.fullName)}. Bienvenue dans votre espace BTCsanté+. Votre identifiant patient est ${data.user.npi || "non renseigné"}.`
      );
      utterance.lang = "fr-FR";
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
      toast("Lecture vocale démarrée.");
    } else {
      toast("La lecture vocale n'est pas disponible dans ce navigateur.", "error");
    }
  };

  return (
    <div>
      <PageHeading
        eyebrow="MON COMPTE"
        title="Paramètres & Sécurité"
        subtitle="Gérez la sécurité de votre compte, votre mot de passe et vos préférences d'accessibilité."
      />

      <div className="settings-layout">
        <div className="card card-pad security-card">
          <SectionHeading
            title="Sécurité du mot de passe"
            subtitle="Changez votre mot de passe pour protéger votre dossier médical."
          />
          {pwError && <div className="form-error" role="alert">{pwError}</div>}
          {pwSuccess && <div className="form-info" role="status"><CheckCircle2 size={16} />{pwSuccess}</div>}
          <form className="form-stack" onSubmit={changePassword}>
            <label className="field">
              <span>Mot de passe actuel *</span>
              <div className="input-icon">
                <LockKeyhole size={16} />
                <input
                  type={pwVisible ? "text" : "password"}
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                  placeholder="Votre mot de passe actuel"
                  autoComplete="current-password"
                  required
                />
              </div>
            </label>
            <div className="form-grid">
              <label className="field">
                <span>Nouveau mot de passe *</span>
                <div className="input-icon">
                  <LockKeyhole size={16} />
                  <input
                    type={pwVisible ? "text" : "password"}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder="12 caractères minimum"
                    autoComplete="new-password"
                    minLength={12}
                    required
                  />
                  <button
                    type="button"
                    className="input-trailing"
                    onClick={() => setPwVisible(!pwVisible)}
                    aria-label={pwVisible ? "Masquer" : "Afficher"}
                  >
                    {pwVisible ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>
              <label className="field">
                <span>Confirmer le mot de passe *</span>
                <div className="input-icon">
                  <ShieldCheck size={16} />
                  <input
                    type={pwVisible ? "text" : "password"}
                    value={confirmPw}
                    onChange={(e) => setConfirmPw(e.target.value)}
                    placeholder="Répétez"
                    autoComplete="new-password"
                    minLength={12}
                    required
                  />
                </div>
              </label>
            </div>
            <p className="form-help">
              Le mot de passe doit comporter au moins 12 caractères et mélanger lettres et chiffres.
            </p>
            <button className="btn btn-primary" disabled={pwSaving || !currentPw || !newPw}>
              {pwSaving ? "Mise à jour en cours..." : "Mettre à jour le mot de passe"}
            </button>
          </form>

          <div className="sessions-box">
            <SectionHeading
              title="Gestion des sessions"
              subtitle="Contrôlez les accès connectés à votre compte patient."
            />
            <div className="session-current-row">
              <div>
                <strong>Session courante</strong>
                <p className="muted-small">Connecté sur cet appareil · Cookie chiffré HTTP-Only</p>
              </div>
              <span className="status-badge status-positive"><i></i> Actif</span>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={logoutAll}>
                <LogOut size={16} /> Déconnecter tous les appareils
              </button>
            </div>
          </div>
        </div>

        <div className="settings-side">
          <div className="card card-pad">
            <SectionHeading
              title="Accessibilité"
              subtitle="Une interface adaptée à vos besoins"
            />
            <div className="setting-option">
              <div className="list-icon blue"><Volume2 size={19} /></div>
              <div>
                <strong>Lecture vocale</strong>
                <span>Écouter un résumé de mon espace</span>
              </div>
              <button className="btn btn-outline btn-sm" onClick={speak}>Écouter</button>
            </div>
            <div className="setting-option">
              <div className="list-icon purple"><FileText size={19} /></div>
              <div>
                <strong>Grande police</strong>
                <span>Améliorer la lisibilité du texte</span>
              </div>
              <button
                className={`toggle-switch ${largeText ? "on" : ""}`}
                onClick={toggleLarge}
                aria-label="Activer la grande police"
                aria-pressed={largeText}
              ><i /></button>
            </div>
          </div>

          <div className="card card-pad">
            <SectionHeading
              title="Accès hors ligne"
              subtitle="Restez informé même sans connexion"
            />
            <div className="setting-option">
              <div className="list-icon mint"><WifiOff size={19} /></div>
              <div>
                <strong>Connexion nécessaire</strong>
                <span>Une page d’information s’affiche si le réseau est indisponible.</span>
              </div>
            </div>
            <p className="setting-note">
              Les pages personnelles, documents et données médicales ne sont pas mis en cache pour un accès hors ligne.
            </p>
            <InstallAppButton />
          </div>

          <div className="card card-pad">
            <SectionHeading
              title="Confidentialité & Droits"
              subtitle="Contrôlez vos données de santé"
            />
            <p className="setting-note">
              Vous disposez d’un droit d’accès, de rectification, d’effacement et de portabilité conformément à la loi 2017-20.
            </p>
            <button className="btn btn-soft btn-full" onClick={() => go("privacy")}>
              <ShieldCheck size={16} /> Ouvrir le centre de confidentialité
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
