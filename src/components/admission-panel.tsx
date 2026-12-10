"use client";

import { useState, type FormEvent } from "react";
import { PatientDetailModal, type ActionResult } from "@/components/shared";
import type { BootstrapData } from "@/lib/types";
import styles from "./professional-workspace.module.css";

type PatientMatch = { id: number; name: string; npi: string };
type Props = { data: BootstrapData; act: (action: string, payload?: Record<string, unknown>) => Promise<ActionResult>; nurse: boolean };

export function AdmissionPanel({ data, act, nurse }: Props) {
  const [npi, setNpi] = useState("");
  const [patient, setPatient] = useState<PatientMatch | null>(null);
  const [checkedIdentity, setCheckedIdentity] = useState(false);
  const [checkedConsent, setCheckedConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [detail, setDetail] = useState<number | null>(null);

  async function lookup(event: FormEvent) {
    event.preventDefault(); setBusy(true); setPatient(null); setCheckedIdentity(false); setCheckedConsent(false); setMessage("");
    try {
      const result = await act("findAdmissionPatient", { npi });
      const match = result.patient as PatientMatch | null;
      setPatient(match || null);
      setMessage(match ? "Vérifiez l'identité de la personne présente avant de continuer." : "Aucun compte patient actif trouvé.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Recherche impossible."); }
    finally { setBusy(false); }
  }
  async function admit(event: FormEvent) {
    event.preventDefault(); if (!patient || !checkedIdentity || !checkedConsent) return;
    setBusy(true); setMessage("");
    try {
      const result = await act("admitPatient", { patientId: patient.id, npi: patient.npi, identityVerified: checkedIdentity, patientAgreed: checkedConsent });
      setMessage(result.message || "Prise en charge enregistrée."); setPatient(null); setNpi(""); setCheckedIdentity(false); setCheckedConsent(false);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Enregistrement impossible."); }
    finally { setBusy(false); }
  }
  async function end(id: number) {
    if (!window.confirm("Clôturer cette prise en charge ? L'accès des soignants de cet établissement s'arrêtera et l'accord de prise en charge sera révoqué. Les autres accords restent enregistrés.")) return;
    setBusy(true); setMessage("");
    try { const result = await act("endAdmission", { id }); setMessage(result.message || "Prise en charge clôturée."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Clôture impossible."); }
    finally { setBusy(false); }
  }

  return <section className={styles.card} data-rise>
    <div className={styles.title}><div><p className={styles.eyebrow}>ACCUEIL DE L’ÉTABLISSEMENT</p><h2>Prise en charge des patients</h2><p>Retrouvez uniquement un compte existant à partir de son NPI complet.</p></div></div>
    <form className={styles.admissionForm} onSubmit={(event) => { void lookup(event); }}>
      <label>NPI complet du patient<input value={npi} onChange={(event) => { setNpi(event.target.value); setPatient(null); setCheckedIdentity(false); setCheckedConsent(false); }} placeholder="SP-..." maxLength={40} required /></label>
      <button className={styles.primary} disabled={busy || !npi.trim()}>Rechercher</button>
    </form>
    {message && <p className={styles.feedback} role="status">{message}</p>}
    {patient && <form className={styles.admissionForm} onSubmit={(event) => { void admit(event); }}>
      <strong>{patient.name} · {patient.npi}</strong>
      <p>Expliquez que les soignants autorisés de cet établissement pourront consulter son dossier et ses documents créés ici, pendant 30 jours au maximum. L’accord peut être retiré par le patient ; il n’autorise pas les modifications médicales.</p>
      <label className={styles.checkRow}><input type="checkbox" checked={checkedIdentity} onChange={(event) => setCheckedIdentity(event.target.checked)} /> J’atteste avoir vérifié l’identité du patient présent.</label>
      <label className={styles.checkRow}><input type="checkbox" checked={checkedConsent} onChange={(event) => setCheckedConsent(event.target.checked)} /> J’atteste avoir expliqué ce partage et recueilli son accord explicite.</label>
      <button className={styles.primary} disabled={busy || !checkedIdentity || !checkedConsent}>Enregistrer la prise en charge</button>
    </form>}
    <div className={styles.title}><div><h2>Patients pris en charge</h2><p>Seuls les accords actifs et non révoqués de cet établissement apparaissent ici.</p></div></div>
    {(data.admissions || []).length ? <div className={styles.list}>{data.admissions!.map((item) => <article className={styles.appointment} key={item.id}>
      <div><strong>{item.patientName}</strong><p>{item.npi || "NPI non renseigné"}</p><span>Enregistré le {new Intl.DateTimeFormat("fr-FR", { dateStyle: "short" }).format(new Date(item.admittedAt))}</span></div>
      <div className={styles.buttons}>{nurse && <button disabled={busy} onClick={() => setDetail(item.patientId)}>Consulter</button>}<button disabled={busy} onClick={() => { void end(item.id); }}>Clôturer</button></div>
    </article>)}</div> : <p className={styles.note}>Aucune prise en charge active dans la liste chargée.</p>}
    {(data.admissions?.length || 0) >= 200 && <p className={styles.note}>Les 200 dernières prises en charge sont affichées.</p>}
    {nurse && <PatientDetailModal patientId={detail} onClose={() => setDetail(null)} role="nurse" />}
  </section>;
}
