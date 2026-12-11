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
  Bell,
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
  ExternalLink,
  Eye,
  EyeOff,
  FileHeart,
  FileText,
  Heart,
  HeartHandshake,
  HeartPulse,
  Hospital,
  Info,
  LocateFixed,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Pill,
  Plus,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Syringe,
  Trash2,
  Upload,
  User,
  UserRound,
  Volume2,
  Wallet,
  WifiOff,
} from "lucide-react";
import { PrivacyCenter } from "@/components/privacy-center";
import { InstallAppButton } from "@/components/pwa";
import {
  Avatar,
  DateTile,
  DocumentPreviewModal,
  EmptyState,
  MetricCard,
  Modal,
  PageHeading,
  SearchField,
  SectionHeading,
  StatusBadge,
  firstName,
  hospitalSelectOptions,
  hour,
  longDate,
  money,
  shortDate,
  type ScreenProps,
} from "@/components/shared";
import { IdentitySearch } from "@/components/identity-search";
import { SearchableSelect } from "@/components/searchable-select";
import type { Hospital as HospitalType, Pharmacy } from "@/lib/types";
import type { SymptomAssessment } from "@/lib/clinical";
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
  if (page === "identity") return <IdentitySearch role={props.data.user.role} act={props.act} toast={props.toast} />;
  if (page === "appointments") return <PatientAppointments {...props} />;
  if (page === "payments") return <PatientPayments {...props} />;
  if (page === "donations") return <PatientDonations {...props} />;
  if (page === "locations") return <PatientLocations {...props} />;
  if (page === "assistant") return <PatientAssistant {...props} />;
  if (page === "notifications") return <PatientNotifications {...props} />;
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
            <button type="button" className="text-link" onClick={() => { onClose(); go("locations"); }}>Consulter les établissements et cabinets référencés</button>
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
/* Modal de détail / paiement                                         */
/* ------------------------------------------------------------------ */

function PaymentModal({ id, onClose, data }: { id: number | null; onClose: () => void; data: ScreenProps["data"] }) {
  const payment = data.payments.find((item) => item.id === id);
  const hospital = data.hospitals.find((item) => item.id === payment?.hospitalId);
  const isPaid = payment?.status === "payé";
  return (
    <Modal open={Boolean(id)} onClose={onClose} title={isPaid ? "Reçu de paiement" : "Régler une facture"} subtitle={isPaid ? `Facture #${payment?.id} acquittée` : "Paiement auprès de l’établissement."} size="small">
      {payment && (
        <div className="form-stack">
          <div className="payment-amount-box">
            <span>{isPaid ? "Montant réglé" : "Montant à régler"}</span>
            <strong>{money(payment.amount)}</strong>
            <small>{payment.title}</small>
          </div>
          {isPaid ? (
            <div className="profile-details">
              <div><span>Établissement</span><strong>{hospital?.shortName || "Établissement"}</strong></div>
              <div><span>Date</span><strong>{longDate(payment.createdAt)}</strong></div>
              <div><span>Mode</span><strong>{payment.provider || "Enregistré en clinique"}</strong></div>
              <div><span>Référence</span><strong>{payment.reference || `#${payment.id}`}</strong></div>
            </div>
          ) : (
            <div className="form-warning">
              <Info size={16} />
              <span>Le paiement en ligne n’est pas encore activé. Réglez cette facture auprès de {hospital?.shortName || "l’établissement"} ; il enregistrera le paiement dans votre espace.</span>
            </div>
          )}
          {!isPaid && hospital?.phone && (
            <a className="btn btn-outline btn-full" href={`tel:${hospital.phone}`}>
              Appeler l’établissement ({hospital.phone})
            </a>
          )}
          <div className="modal-actions">
            {isPaid && (
              <button type="button" className="btn btn-outline" onClick={() => window.print()}>
                <Printer size={15} /> Imprimer le reçu
              </button>
            )}
            <button className="btn btn-primary" onClick={onClose}>Fermer</button>
          </div>
        </div>
      )}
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
  const pendingPayments = data.payments.filter((item) => item.status === "en attente").length;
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
      <button type="button" className={`${patientStyles.summaryTile} ${pendingPayments > 0 ? patientStyles.summaryTileAlert : ""}`} onClick={() => go("payments")}>
        <span><Wallet size={20} /></span>
        <div><strong>{pendingPayments}</strong><span>Facture{pendingPayments > 1 ? "s" : ""} à régler</span></div>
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
/* 8. Paiements                                                       */
/* ------------------------------------------------------------------ */

function PatientPayments(props: ScreenProps) {
  const { data } = props;
  const [selected, setSelected] = useState<number | null>(null);
  const [tab, setTab] = useState<"toutes" | "attente" | "payees">("toutes");
  const due = data.payments.filter((item) => item.status !== "payé");
  const paid = data.payments.filter((item) => item.status === "payé");
  const visible = (tab === "attente" ? due : tab === "payees" ? paid : data.payments).slice().reverse();

  return (
    <div>
      <PageHeading eyebrow="FINANCES DE SANTÉ" title="Paiements & Factures" subtitle="Retrouvez l’historique de vos prestations de soins et imprimez vos reçus." />
      <div className="metrics-grid three">
        <MetricCard icon={Wallet} label="Factures en attente" value={String(due.length).padStart(2, "0")} sub="À régler en clinique" tone="orange" />
        <MetricCard icon={CheckCircle2} label="Factures réglées" value={String(paid.length).padStart(2, "0")} sub="Prestations acquittées" tone="mint" />
        <MetricCard icon={FileText} label="Total engagé" value={money(data.payments.reduce((sum, item) => sum + item.amount, 0))} sub="Dépenses cumulées" tone="blue" />
      </div>

      <section className="card card-pad">
        <SectionHeading title="Mes factures et reçus" subtitle="Consultez le détail ou imprimez un reçu acquitté" />
        <div className="tabs">
          {([["toutes", `Toutes (${data.payments.length})`], ["attente", `En attente (${due.length})`], ["payees", `Payées (${paid.length})`]] as const).map(([key, label]) => (
            <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>
        {visible.length ? (
          <div className="payment-list">
            {visible.map((item) => {
              const isPaid = item.status === "payé";
              return (
                <div className="payment-row" key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <span>{data.hospitals.find((h) => h.id === item.hospitalId)?.shortName || "Établissement"} · {shortDate(item.createdAt)}{isPaid && item.reference ? ` · Réf. ${item.reference}` : ""}</span>
                  </div>
                  <div className="payment-amount">{money(item.amount)}</div>
                  <StatusBadge status={item.status} />
                  <button className={`btn ${isPaid ? "btn-outline" : "btn-primary"} btn-sm`} onClick={() => setSelected(item.id)}>
                    {isPaid ? "Reçu" : "Détails"}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState icon={CheckCircle2} title="Aucune facture dans cette catégorie" description="Vos prestations de soins et reçus apparaîtront ici." />
        )}
      </section>

      <PaymentModal id={selected} onClose={() => setSelected(null)} data={data} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 9. Don de sang                                                     */
/* ------------------------------------------------------------------ */

function PatientDonations({ data, act }: ScreenProps) {
  const [hospitalId, setHospitalId] = useState(String(data.hospitals[0]?.id || ""));
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [cancelingId, setCancelingId] = useState<number | null>(null);
  const donations = [...data.donations].sort((a, b) => new Date(b.donatedAt).getTime() - new Date(a.donatedAt).getTime());
  const completedCount = donations.filter((d) => d.status === "effectué").length;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await act("planDonation", { hospitalId: Number(hospitalId), date });
      setDate("");
    } catch {
      /* feedback fourni par act */
    } finally {
      setSaving(false);
    }
  };

  const cancel = async (id: number) => {
    if (!window.confirm("Annuler ce rendez-vous de don de sang ?")) return;
    setCancelingId(id);
    try {
      await act("cancelDonation", { id });
    } catch { /* toast fourni par act */ } finally {
      setCancelingId(null);
    }
  };

  return (
    <div>
      <PageHeading eyebrow="SOLIDARITÉ NATIONALE" title="Don de sang" subtitle="Chaque don sauve des vies dans les hôpitaux béninois." />
      <div className="donation-hero">
        <div className="donation-heart"><Heart size={30} /></div>
        <div>
          <h2>{completedCount > 0 ? `${completedCount} don${completedCount > 1 ? "s" : ""} effectué${completedCount > 1 ? "s" : ""} · jusqu’à ${completedCount * 3} vies aidées.` : "Un geste simple qui sauve trois vies."}</h2>
          <p>Planifiez votre prochain don de sang dans l’établissement partenaire de votre choix.</p>
        </div>
      </div>

      <div className="dashboard-columns">
        <div className="dashboard-main-column">
          <section className="card card-pad">
            <SectionHeading title="Planifier un don" subtitle="Choisissez votre centre de collecte" />
            <form className="form-stack" onSubmit={submit}>
              <label className="field">
                <span>Centre de collecte *</span>
                <SearchableSelect
                  value={hospitalId}
                  onChange={setHospitalId}
                  options={hospitalSelectOptions(data)}
                />
              </label>
              <label className="field">
                <span>Date souhaitée *</span>
                <input type="date" value={date} min={data.serverTime.slice(0, 10)} onChange={(e) => setDate(e.target.value)} required />
              </label>
              <button className="btn btn-primary" disabled={saving || !date}>
                {saving ? "Enregistrement..." : "Confirmer mon intention de don"}
              </button>
            </form>
          </section>

          <section className="card card-pad">
            <SectionHeading title="Mes dons de sang" subtitle="Historique et rendez-vous planifiés" />
            {donations.length ? (
              <div className="recent-list">
                {donations.map((d) => (
                  <div className="recent-row" key={d.id}>
                    <div className="list-icon rose"><Droplets size={18} /></div>
                    <div>
                      <strong>Don de sang · {data.hospitals.find((h) => h.id === d.hospitalId)?.shortName || "Centre national"}</strong>
                      <span>{shortDate(d.donatedAt)}</span>
                    </div>
                    <StatusBadge status={d.status} />
                    {d.status === "planifié" && (
                      <button type="button" className="btn btn-outline btn-sm" disabled={cancelingId === d.id} onClick={() => cancel(d.id)}>
                        Annuler
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={Droplets} title="Aucun don planifié" description="Planifiez votre premier don dès aujourd’hui." />
            )}
          </section>
        </div>

        <div className="dashboard-side-column">
          <div className="card card-pad">
            <SectionHeading title="Mon profil donneur" subtitle="Informations transfusionnelles" />
            <div className="blood-profile-box">
              <Droplets size={32} className="blood-drop-icon" />
              <div>
                <span>Groupe sanguin</span>
                <strong>{data.user.bloodGroup || "Non renseigné"}</strong>
              </div>
            </div>
            <p className="setting-note">Votre groupe sanguin est vérifié lors de votre premier don médicalisé.</p>
          </div>
          <div className="card card-pad" style={{ marginTop: 18 }}>
            <SectionHeading title="Critères usuels" subtitle="Vérifiés sur place par le médecin" />
            <ul style={{ margin: 0, paddingLeft: 18, color: "var(--ink-2)", display: "grid", gap: 6, fontSize: 14 }}>
              <li>Être âgé(e) de 18 à 65 ans et peser au moins 50 kg</li>
              <li>Être en bonne forme générale (pas de fièvre récente)</li>
              <li>Respecter un délai minimal de 8 semaines entre deux dons</li>
              <li>Bien s’hydrater et manger léger avant le prélèvement</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 10. Trouver un centre                                              */
/* ------------------------------------------------------------------ */

const FACILITY_CATEGORY_LABELS: Record<string, string> = {
  alternative: "Médecine alternative",
  blood_bank: "Banque de sang",
  birthing_centre: "Maternité",
  centre: "Centre de santé",
  clinic: "Clinique",
  dentist: "Cabinet dentaire",
  doctor: "Cabinet médical",
  doctors: "Cabinet médical",
  hospital: "Hôpital / centre de soins",
  laboratory: "Laboratoire médical",
  nurse: "Soins infirmiers",
  psychotherapist: "Psychothérapie",
  rehabilitation: "Réadaptation",
  social_facility: "Structure médico-sociale",
  yes: "Structure de santé (catégorie non précisée)",
  pharmacy: "Pharmacie",
};

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function PatientLocations({ data, act, go, toast }: ScreenProps) {
  const [tab, setTab] = useState<"hospitals" | "pharmacies">("hospitals");
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [cityFilter, setCityFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const search = query.toLowerCase();
  const pageSize = 30;

  const locateMe = () => {
    if (!("geolocation" in navigator)) {
      toast("La géolocalisation n’est pas disponible sur ce navigateur.", "error");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setPage(0);
        setLocating(false);
        toast("Centres triés par proximité autour de votre position.");
      },
      () => {
        setLocating(false);
        toast("Position refusée ou indisponible. Utilisez la recherche par ville.", "error");
      },
      { timeout: 8000, maximumAge: 60_000 }
    );
  };

  const hospitals = [
    ...data.hospitals.map((hospital) => ({
      id: `hospital-${hospital.id}`,
      partnerId: hospital.id,
      osmId: null as number | null,
      name: hospital.name,
      category: hospital.type,
      city: hospital.city,
      address: hospital.address,
      phone: hospital.phone || null,
      details: `Capacité : ${hospital.bedsTotal} lits (${hospital.bedsTotal - hospital.bedsOccupied} disponibles)`,
      status: hospital.isActive ? "actif" : "inactif",
      categoryKey: hospital.type,
      lat: hospital.latitude,
      lng: hospital.longitude,
      sourceUrl: null,
      sourceName: null,
      sourceLicense: null,
      sourceSnapshotDate: null,
    })),
    ...data.healthFacilities.filter((facility) => facility.kind === "facility").map((facility) => ({
      id: `osm-${facility.id}`,
      partnerId: null as number | null,
      osmId: facility.id,
      name: facility.name || `${FACILITY_CATEGORY_LABELS[facility.category] || "Établissement"} (nom non renseigné dans OpenStreetMap)`,
      category: FACILITY_CATEGORY_LABELS[facility.category === "doctors" ? "doctor" : facility.category] || facility.category.replaceAll("_", " "),
      city: facility.city || facility.locality || "Localité non renseignée",
      address: facility.address,
      phone: facility.phone,
      details: null,
      status: null,
      categoryKey: facility.category === "doctors" ? "doctor" : facility.category,
      lat: facility.latitude,
      lng: facility.longitude,
      sourceUrl: facility.sourceUrl,
      sourceName: facility.sourceName,
      sourceLicense: facility.sourceLicense,
      sourceSnapshotDate: facility.sourceSnapshotDate,
    })),
  ];
  const pharmacies = [
    ...data.pharmacies.map((pharmacy) => ({
      id: `pharmacy-${pharmacy.id}`,
      osmId: null as number | null,
      name: pharmacy.name,
      category: "Pharmacie",
      city: pharmacy.city,
      address: pharmacy.address,
      phone: pharmacy.phone || null,
      hours: pharmacy.hours || null,
      categoryKey: "pharmacy",
      lat: pharmacy.latitude,
      lng: pharmacy.longitude,
      sourceUrl: null,
      sourceName: null,
      sourceLicense: null,
      sourceSnapshotDate: null,
    })),
    ...data.healthFacilities.filter((facility) => facility.kind === "pharmacy").map((facility) => ({
      id: `osm-${facility.id}`,
      osmId: facility.id,
      name: facility.name || "Pharmacie (nom non renseigné dans OpenStreetMap)",
      category: "Pharmacie",
      city: facility.city || facility.locality || "Localité non renseignée",
      address: facility.address,
      phone: facility.phone,
      hours: facility.openingHours,
      categoryKey: "pharmacy",
      lat: facility.latitude,
      lng: facility.longitude,
      sourceUrl: facility.sourceUrl,
      sourceName: facility.sourceName,
      sourceLicense: facility.sourceLicense,
      sourceSnapshotDate: facility.sourceSnapshotDate,
    })),
  ];
  const currentList = tab === "hospitals" ? hospitals : pharmacies;
  const categoryOptions = [...new Map(currentList.map((location) => [location.categoryKey, location.category])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1], "fr"));
  const cityOptions = [...new Set(currentList.map((location) => location.city).filter((c) => c && !c.includes("non renseignée")))]
    .sort((a, b) => a.localeCompare(b, "fr"));
  const searchSuggestions = currentList
    .filter((location) => !location.name.includes("nom non renseigné"))
    .filter((location) => !search || `${location.name} ${location.city}`.toLowerCase().includes(search))
    .slice(0, 50);
  const matchesLocation = (location: { categoryKey: string; name: string; city: string; category: string }) =>
    (categoryFilter === "all" || location.categoryKey === categoryFilter) &&
    (cityFilter === "all" || location.city === cityFilter) &&
    `${location.name} ${location.city} ${location.category}`.toLowerCase().includes(search);
  const withDist = <T extends { lat: number | null; lng: number | null }>(list: T[]) => {
    const mapped = list.map((item) => ({
      ...item,
      distance: userCoords && item.lat !== null && item.lng !== null
        ? distanceKm(userCoords.lat, userCoords.lng, item.lat, item.lng)
        : null,
    }));
    if (!userCoords) return mapped;
    return mapped.sort((a, b) => (a.distance ?? 99999) - (b.distance ?? 99999));
  };
  const matchingHospitals = withDist(hospitals.filter(matchesLocation));
  const matchingPharmacies = withDist(pharmacies.filter(matchesLocation));
  const visibleHospitals = matchingHospitals.slice(page * pageSize, (page + 1) * pageSize);
  const visiblePharmacies = matchingPharmacies.slice(page * pageSize, (page + 1) * pageSize);
  const matchingCount = tab === "hospitals" ? matchingHospitals.length : matchingPharmacies.length;
  const updateQuery = (value: string) => { setQuery(value); setPage(0); };
  const updateCategory = (value: string) => { setCategoryFilter(value); setPage(0); };
  const updateCity = (value: string) => { setCityFilter(value); setPage(0); };

  return (
    <div>
      <PageHeading
        eyebrow="RÉSEAU DE SANTÉ"
        title="Trouver un centre"
        subtitle="Établissements de santé et pharmacies cartographiés au Bénin. Vérifiez les informations avant de vous déplacer."
        action={
          <div className="table-actions" style={{ flexWrap: "wrap" }}>
            <button type="button" className={`btn ${userCoords ? "btn-primary" : "btn-soft"}`} disabled={locating} onClick={locateMe}>
              <LocateFixed size={16} /> {locating ? "Localisation..." : userCoords ? "Trié près de moi" : "Près de moi"}
            </button>
            <Link href="/annuaire" className="btn btn-outline">Annuaire public <ArrowRight size={16} /></Link>
          </div>
        }
      />
      <div className="location-toolbar">
        <div className="tabs">
          <button className={tab === "hospitals" ? "active" : ""} onClick={() => { setTab("hospitals"); updateCategory("all"); updateCity("all"); }}>Établissements & professionnels ({hospitals.length})</button>
          <button className={tab === "pharmacies" ? "active" : ""} onClick={() => { setTab("pharmacies"); updateCategory("all"); updateCity("all"); }}>Pharmacies ({pharmacies.length})</button>
        </div>
        <label className="field location-category-filter"><span>Ville</span><select value={cityFilter} onChange={(event) => updateCity(event.target.value)}><option value="all">Toutes les villes</option>{cityOptions.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <label className="field location-category-filter"><span>Type</span><select value={categoryFilter} onChange={(event) => updateCategory(event.target.value)}><option value="all">Tous les types</option>{categoryOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <div className="search-field">
          <Search size={16} />
          <input value={query} onChange={(e) => updateQuery(e.target.value)} placeholder="Rechercher un nom ou une ville..." list="health-location-suggestions" aria-label="Rechercher un établissement par nom ou ville" />
          <datalist id="health-location-suggestions">{searchSuggestions.map((location) => <option key={location.id} value={location.name} label={`${location.city} · ${location.category}`} />)}</datalist>
        </div>
      </div>

      <div className="location-grid">
        {tab === "hospitals" ? (
          visibleHospitals.length ? (
            visibleHospitals.map((hospital) => (
              <div className="location-card" key={hospital.id}>
                <div className="location-card-head">
                  <div>
                    <span className="type-tag blue">{hospital.category.toUpperCase()}{hospital.distance !== null ? ` · ${hospital.distance < 1 ? `${Math.round(hospital.distance * 1000)} m` : `${hospital.distance.toFixed(1)} km`}` : ""}</span>
                    <h3>{hospital.name}</h3>
                  </div>
                  <Hospital size={22} className="location-icon" />
                </div>
                <p><MapPin size={14} /> {hospital.address ? `${hospital.address}, ` : ""}{hospital.city}</p>
                {hospital.phone && <p><Phone size={14} /> <a href={`tel:${hospital.phone}`}>{hospital.phone}</a></p>}
                <div className="location-card-foot">
                  {hospital.details ? <><span>{hospital.details}</span>{hospital.status && <StatusBadge status={hospital.status} />}</> : <span>Établissement cartographié · activité à confirmer</span>}
                </div>
                {hospital.partnerId && hospital.status === "actif" && (
                  <button type="button" className="btn btn-soft btn-sm" style={{ marginTop: 10 }} onClick={() => setBookingOpen(true)}>
                    <CalendarDays size={14} /> Prendre rendez-vous
                  </button>
                )}
                {hospital.osmId && (
                  <Link href={`/annuaire/${hospital.osmId}`} className="text-link" style={{ marginTop: 8 }}>
                    Voir la fiche établissement <ArrowRight size={13} />
                  </Link>
                )}
                {hospital.sourceUrl && <p className="location-source">Source : {hospital.sourceName} · relevé du {shortDate(hospital.sourceSnapshotDate)} · {hospital.sourceLicense} · <a href={hospital.sourceUrl} target="_blank" rel="noreferrer">Voir la carte<ExternalLink size={12} /></a></p>}
              </div>
            ))
          ) : (
            <EmptyState title="Aucun établissement trouvé" />
          )
        ) : visiblePharmacies.length ? (
          visiblePharmacies.map((pharmacy) => (
            <div className="location-card" key={pharmacy.id}>
              <div className="location-card-head">
                <div>
                  <span className="type-tag mint">PHARMACIE{pharmacy.distance !== null ? ` · ${pharmacy.distance < 1 ? `${Math.round(pharmacy.distance * 1000)} m` : `${pharmacy.distance.toFixed(1)} km`}` : ""}</span>
                  <h3>{pharmacy.name}</h3>
                </div>
                <Pill size={22} className="location-icon" />
              </div>
              <p><MapPin size={14} /> {pharmacy.address ? `${pharmacy.address}, ` : ""}{pharmacy.city}</p>
              {pharmacy.phone && <p><Phone size={14} /> <a href={`tel:${pharmacy.phone}`}>{pharmacy.phone}</a></p>}
              <div className="location-card-foot">
                <span>{pharmacy.hours ? `Horaires déclarés : ${pharmacy.hours}` : "Horaires non renseignés"}</span>
                <span className="status-badge">Garde non renseignée</span>
              </div>
              {pharmacy.osmId && (
                <Link href={`/annuaire/${pharmacy.osmId}`} className="text-link" style={{ marginTop: 8 }}>
                  Voir la fiche pharmacie <ArrowRight size={13} />
                </Link>
              )}
              {pharmacy.sourceUrl && <p className="location-source">Source : {pharmacy.sourceName} · relevé du {shortDate(pharmacy.sourceSnapshotDate)} · {pharmacy.sourceLicense} · <a href={pharmacy.sourceUrl} target="_blank" rel="noreferrer">Voir la carte<ExternalLink size={12} /></a></p>}
            </div>
          ))
        ) : (
          <EmptyState title="Aucune pharmacie trouvée" />
        )}
      </div>
      {matchingCount > pageSize && <div className="location-pagination">
        <span>{page * pageSize + 1}–{Math.min((page + 1) * pageSize, matchingCount)} sur {matchingCount}</span>
        <button className="btn btn-outline btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Précédent</button>
        <button className="btn btn-outline btn-sm" disabled={(page + 1) * pageSize >= matchingCount} onClick={() => setPage(page + 1)}>Suivant</button>
      </div>}
      <p className="location-data-note">La position GPS reste dans votre navigateur et n’est jamais envoyée au serveur. Les noms proposés sont ceux des lieux ou cabinets cartographiés, pas un annuaire vérifié de médecins individuels. Ces données OpenStreetMap peuvent être incomplètes ou anciennes et ne confirment ni l’activité ni l’ouverture. Les médecins réservables doivent être inscrits et validés dans le réseau BTCsanté+. Aucun calendrier de pharmacie de garde daté et vérifiable n’étant disponible, aucune garde actuelle n’est affichée. <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">Attribution et licence OpenStreetMap<ExternalLink size={12} /></a></p>
      <BookingModal open={bookingOpen} onClose={() => setBookingOpen(false)} data={data} act={act} go={go} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 11. Assistant santé                                                */
/* ------------------------------------------------------------------ */

function PatientAssistant({ go, openEmergency }: ScreenProps) {
  const [messages, setMessages] = useState<Array<{ sender: "user" | "bot"; text: string; assessment?: SymptomAssessment }>>([
    {
      sender: "bot",
      text: "Bonjour ! Je suis l'assistant d'orientation BTCsanté+. Décrivez vos symptômes ou choisissez une situation ci-dessous pour recevoir une orientation adaptée. En cas d'urgence vitale, contactez immédiatement le SAMU (112 / 118).",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);

  const quickSymptoms = [
    "Fièvre et frissons depuis 24h",
    "Maux de tête et vertiges",
    "Toux et fatigue",
    "Douleur au ventre et nausées",
    "Douleur thoracique ou essoufflement",
  ];

  const sendText = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { sender: "user", text: clean }]);
    setLoading(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: sessionHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ symptoms: clean, aiConsent }),
      });
      const data = await response.json();
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: [data.reply || "Je vous invite à consulter un médecin pour une évaluation clinique complète.", data.notice].filter(Boolean).join("\n\n"),
          assessment: data.assessment,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { sender: "bot", text: "Impossible de joindre le service d'orientation pour le moment. Consultez un praticien." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const send = (event: FormEvent) => {
    event.preventDefault();
    void sendText(input);
  };

  return (
    <div>
      <PageHeading eyebrow="ORIENTATION CLINIQUE" title="Assistant de santé" subtitle="Évaluez vos symptômes et obtenez des conseils d'orientation sécurisés." />
      <div className="assistant-layout">
        <div className="card assistant-chat-card">
          <div className="quick-pick-row" style={{ padding: "14px 18px 0" }}>
            <span className="quick-pick-label">Exemples rapides :</span>
            <div className="quick-pick-chips">
              {quickSymptoms.map((sym) => (
                <button type="button" key={sym} className="quick-pick-chip" disabled={loading} onClick={() => sendText(sym)}>
                  {sym}
                </button>
              ))}
            </div>
          </div>
          <div className="chat-messages">
            {messages.map((m, i) => (
              <div className={`chat-bubble ${m.sender}`} key={i}>
                {m.assessment && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                    <span className={`type-tag ${m.assessment.level === "urgence" ? "orange" : m.assessment.level === "rapide" ? "purple" : "mint"}`}>
                      {m.assessment.level === "urgence" ? "URGENCE" : m.assessment.level === "rapide" ? "AVIS RAPIDE" : "ORIENTATION"}
                    </span>
                    {m.assessment.recommendedSpecialty && (
                      <small style={{ color: "var(--muted)" }}>Service conseillé : <strong>{m.assessment.recommendedSpecialty}</strong></small>
                    )}
                  </div>
                )}
                <p>{m.text}</p>
                {m.assessment?.recommendations && m.assessment.recommendations.length > 0 && (
                  <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 13, color: "var(--ink-2)" }}>
                    {m.assessment.recommendations.map((rec) => <li key={rec}>{rec}</li>)}
                  </ul>
                )}
                {m.assessment?.level === "urgence" && (
                  <div className="alert-urgent">
                    <AlertCircle size={16} />
                    <span>Urgence détectée : consultez sans délai un service d’urgences (112 / 118).</span>
                  </div>
                )}
              </div>
            ))}
            {loading && <div className="chat-bubble bot"><span className="typing-dots">Analyse en cours...</span></div>}
          </div>
          <label className="assistant-consent">
            <input type="checkbox" checked={aiConsent} onChange={(event) => setAiConsent(event.target.checked)} />
            <span>J’accepte que Google AI Studio (Gemini), si configuré, analyse mon texte pour affiner l’orientation. Ce texte sera transmis à Google. Sans cet accord ou si Gemini n’est pas configuré, l’analyse reste locale ; évitez d’inclure des informations identifiantes.</span>
          </label>
          <form className="chat-input-row" onSubmit={send}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Décrivez ce que vous ressentez (fièvre, douleurs, toux...)"
              disabled={loading}
            />
            <button className="btn btn-primary" disabled={loading || !input.trim()}>
              <Send size={16} />
            </button>
          </form>
        </div>

        <div className="assistant-side">
          <div className="card card-pad">
            <SectionHeading title="Avertissement médical" subtitle="Outil d’aide à la décision" />
            <p className="setting-note">Cet assistant ne fournit pas de diagnostic médical et ne remplace pas une consultation avec un médecin qualifié.</p>
            <button className="btn btn-primary btn-full" onClick={() => go("appointments")}>
              <CalendarDays size={16} /> Prendre un rendez-vous
            </button>
            <button className="btn btn-soft btn-full" style={{ marginTop: 10 }} onClick={() => go("locations")}>
              <MapPin size={16} /> Trouver un centre proche
            </button>
            <button className="btn btn-danger btn-full" style={{ marginTop: 10 }} onClick={openEmergency}>
              <HeartPulse size={16} /> Numéros d’urgence (112)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 12. Notifications                                                  */
/* ------------------------------------------------------------------ */

function PatientNotifications({ data, act }: ScreenProps) {
  const items = [...data.notifications].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div>
      <PageHeading
        eyebrow="MON ESPACE PATIENT"
        title="Notifications"
        subtitle="Vos rappels, confirmations de rendez-vous et actualités de santé."
        action={
          items.some((item) => !item.isRead) && (
            <button className="btn btn-outline" onClick={() => act("markAllNotifications").catch(() => { })}>
              <Check size={17} /> Tout marquer comme lu
            </button>
          )
        }
      />
      <section className="card card-pad">
        <SectionHeading title="Toutes mes notifications" subtitle={`${items.filter((item) => !item.isRead).length} non lue(s)`} />
        {items.length ? (
          items.map((item) => (
            <button
              className={`notification-row ${!item.isRead ? "unread" : ""}`}
              key={item.id}
              onClick={() => {
                if (!item.isRead) act("markNotification", { id: item.id }).catch(() => { });
              }}
            >
              <div className={`list-icon ${item.category === "rendez-vous" ? "blue" : item.category === "securite" ? "orange" : "mint"}`}>
                {item.category === "rendez-vous" ? <CalendarDays size={18} /> : item.category === "securite" ? <ShieldCheck size={18} /> : <Bell size={18} />}
              </div>
              <div>
                <strong>{item.title}</strong>
                <p>{item.message}</p>
                <span>{shortDate(item.createdAt)} · {hour(item.createdAt)}</span>
              </div>
              {!item.isRead && <i className="notification-dot" />}
            </button>
          ))
        ) : (
          <EmptyState icon={Bell} title="Tout est à jour" description="Vos prochaines alertes et rappels s'afficheront ici." />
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
