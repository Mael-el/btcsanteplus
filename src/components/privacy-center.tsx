"use client";

import { useState, type FormEvent } from "react";
import { Clock3, Download, FileText, LockKeyhole, Plus, ShieldCheck, UserCheck, X } from "lucide-react";
import { Avatar, EmptyState, Modal, PageHeading, SectionHeading, StatusBadge, shortDate, type ScreenProps } from "@/components/shared";

export function PrivacyCenter(props: ScreenProps) {
  const { data, act, toast } = props;
  const [sharing, setSharing] = useState(false);
  const [hospitalSharing, setHospitalSharing] = useState(false);
  const [hospitalId, setHospitalId] = useState("");
  const [hospitalAgreed, setHospitalAgreed] = useState(false);
  const [shareDocuments, setShareDocuments] = useState(false);
  const [doctorId, setDoctorId] = useState("");
  const [purpose, setPurpose] = useState("");
  const [doctorCanModify, setDoctorCanModify] = useState(false);
  const [doctorCanViewDocs, setDoctorCanViewDocs] = useState(true);
  const [requestType, setRequestType] = useState("accès");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<number | null>(null);

  const requests = data.consentRequests || [];
  const pending = requests.filter((item) => item.status === "en attente" && !item.revokedAt);
  const active = requests.filter((item) => item.status === "accordé" && !item.revokedAt && new Date(item.expiresAt) > new Date());
  const history = requests.filter((item) => item.status === "refusé" || item.revokedAt || (item.status === "accordé" && new Date(item.expiresAt) <= new Date()));

  const decide = async (id: number, decision: "accorder" | "refuser", canModify: boolean) => {
    setBusy(id);
    try {
      const result = await act("decideConsent", { id, decision, canModify });
      toast(result.message || "Décision enregistrée.");
    } catch { /* le toast d'erreur est déjà affiché par act */ } finally { setBusy(null); }
  };

  const toggleModify = async (id: number, canModify: boolean) => {
    setBusy(id);
    try { const result = await act("updateConsentPermissions", { id, canModify }); toast(result.message || "Permissions mises à jour."); }
    catch { /* idem */ } finally { setBusy(null); }
  };

  const toggleDocuments = async (id: number, canViewDocuments: boolean) => {
    setBusy(id);
    try { const result = await act("updateConsentPermissions", { id, canViewDocuments }); toast(result.message || "Accès aux documents mis à jour."); }
    catch { /* idem */ } finally { setBusy(null); }
  };

  const revoke = async (id: number) => {
    if (!window.confirm("Révoquer cette autorisation ? D’autres autorisations actives peuvent continuer à donner accès.")) return;
    setBusy(id);
    try { const result = await act("revokeConsent", { id }); toast(result.message || "Autorisation révoquée."); }
    catch { /* idem */ } finally { setBusy(null); }
  };

  const grant = async (event: FormEvent) => {
    event.preventDefault(); setBusy(-1);
    try {
      await act("grantConsent", {
        doctorId: Number(doctorId),
        purpose,
        canModify: doctorCanModify,
        canViewDocuments: doctorCanViewDocs,
      });
      setSharing(false);
      setPurpose("");
      setDoctorId("");
      setDoctorCanModify(false);
      setDoctorCanViewDocs(true);
    } catch { /* idem */ } finally { setBusy(null); }
  };

  const requestRight = async (event: FormEvent) => {
    event.preventDefault(); setBusy(-2);
    try { await act("privacyRequest", { type: requestType, message }); setMessage(""); }
    catch { /* idem */ } finally { setBusy(null); }
  };

  return <div>
    <PageHeading
      eyebrow="MES DONNÉES, MES DROITS"
      title="Confidentialité & accès"
      subtitle="Vous décidez qui consulte votre dossier, ce qu’il peut modifier, et pour combien de temps."
      action={<a className="btn btn-outline" href="/confidentialite" target="_blank" rel="noreferrer"><ShieldCheck size={17} />Lire la politique</a>}
    />

    <div className="privacy-banner" data-rise><div className="list-icon mint"><LockKeyhole size={24} /></div><div><h2>Votre dossier vous appartient.</h2><p>Un NPI identifie une personne, il n’ouvre aucun dossier. Seul un consentement actif délivré par vous permet à un professionnel de consulter ou de modifier vos données.</p></div><div><button className="btn btn-primary" onClick={() => setHospitalSharing(true)}><Plus size={16} />Autoriser un établissement</button> <button className="btn btn-outline" onClick={() => setSharing(true)}>Autoriser un médecin</button></div></div>

    {pending.length > 0 && <section className="card card-pad consent-pending">
      <SectionHeading title={`${pending.length} demande${pending.length > 1 ? "s" : ""} en attente de votre décision`} subtitle="Aucun accès n’est ouvert tant que vous n’avez pas répondu" />
      {pending.map((request) => <div className="consent-request" key={request.id}>
        <Avatar name={request.requesterName} size={42} />
        <div className="consent-request-main">
          <strong>{request.requesterName}</strong>
          <span>{request.requesterRole}{request.requesterSpecialty ? ` · ${request.requesterSpecialty}` : ""}</span>
          <p>{request.requestMessage || request.purpose}</p>
          <small>Demandé le {shortDate(request.requestedAt || request.createdAt)}</small>
        </div>
        <div className="consent-request-actions">
          <button className="btn btn-primary btn-sm" disabled={busy === request.id} onClick={() => decide(request.id, "accorder", false)}>Consulter</button>
          <button className="btn btn-outline btn-sm" disabled={busy === request.id} onClick={() => decide(request.id, "accorder", true)}>Consulter et modifier</button>
          <button className="btn btn-danger btn-sm" disabled={busy === request.id} onClick={() => decide(request.id, "refuser", false)}><X size={14} />Refuser</button>
        </div>
      </div>)}
    </section>}

    <section className="card card-pad">
      <SectionHeading title="Autorisations actives" subtitle="Une prise en charge autorisée est nécessaire pour accéder au dossier. Un accord nominatif peut donner des droits supplémentaires et ne suffit pas à lui seul." />
      {active.length ? <div className="consent-list">{active.map((grant) => <div className="consent-row" key={grant.id}>
        <div className="consent-row-head">
          <div className="list-icon mint"><UserCheck size={18} /></div>
          <div><strong>{grant.requesterName}</strong><span>{grant.requesterRole} · expire le {shortDate(grant.expiresAt)}</span></div>
          <StatusBadge status="accorde" />
        </div>
        <p className="consent-purpose">Motif : {grant.purpose}</p>
        <div className="consent-perms">
          <label className="consent-perm"><input type="checkbox" checked readOnly disabled /><span>Consulter le dossier</span></label>
          <label className="consent-perm"><input type="checkbox" checked={grant.canModify} disabled={busy === grant.id} onChange={(event) => toggleModify(grant.id, event.target.checked)} /><span>Modifier les données médicales</span></label>
          <label className="consent-perm"><input type="checkbox" checked={grant.canViewDocuments} disabled={busy === grant.id} onChange={(event) => toggleDocuments(grant.id, event.target.checked)} /><span>Accéder aux documents</span></label>
        </div>
        <div className="consent-row-foot">
          <span className="muted-small">Accordé le {shortDate(grant.decidedAt || grant.createdAt)}</span>
          <button className="btn btn-outline btn-sm" disabled={busy === grant.id} onClick={() => revoke(grant.id)}><X size={14} />Révoquer</button>
        </div>
      </div>)}</div> : <EmptyState icon={ShieldCheck} title="Aucune autorisation active" description="Vos données médicales ne sont accessibles à aucun professionnel pour le moment." />}
    </section>

    <div className="dashboard-columns" style={{ marginTop: 20 }}>
      <section className="card card-pad">
        <SectionHeading title="Exercer mes droits" subtitle="Loi n° 2017-20 · accès, rectification, effacement ou opposition" />
        <form className="form-stack" onSubmit={requestRight}>
          <label className="field">
            <span>Type de demande *</span>
            <select value={requestType} onChange={(event) => setRequestType(event.target.value)}>
              <option value="accès">Droit d’accès à mes données</option>
              <option value="rectification">Rectification d’une information</option>
              <option value="effacement">Demande d’effacement</option>
              <option value="opposition">Opposition au traitement</option>
            </select>
          </label>
          <label className="field">
            <span>Précisions (10 à 1 000 caractères) *</span>
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={4}
              minLength={10}
              maxLength={1000}
              placeholder="Décrivez précisément l’information concernée ou votre demande..."
              required
            />
          </label>
          <button className="btn btn-primary" disabled={busy === -2 || message.trim().length < 10}>
            {busy === -2 ? "Envoi en cours..." : "Transmettre ma demande"}
          </button>
        </form>
      </section>

      <section className="card card-pad">
        <SectionHeading title="Portabilité & suivi des demandes" subtitle="Exportez vos données ou suivez vos demandes" />
        <div className="table-actions" style={{ marginBottom: 18, flexWrap: "wrap" }}>
          <a className="btn btn-outline btn-sm" href="/api/export?type=dossier"><Download size={15} /> Dossier PDF</a>
          <a className="btn btn-soft btn-sm" href="/api/privacy/export"><Download size={15} /> Export complet JSON</a>
        </div>
        {data.privacyRequests.length ? (
          <div className="consent-list">
            {[...data.privacyRequests].reverse().map((item) => (
              <div className="consent-row consent-row-muted" key={item.id}>
                <div className="consent-row-head">
                  <div className="list-icon blue"><FileText size={17} /></div>
                  <div><strong>Demande : {item.type}</strong><span>Déposée le {shortDate(item.createdAt)}{item.reviewedAt ? ` · mise à jour le ${shortDate(item.reviewedAt)}` : ""}</span></div>
                  <StatusBadge status={item.status} />
                </div>
                <p className="consent-purpose">{item.message}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="form-help">Aucune demande d’exercice de droits déposée pour le moment.</p>
        )}
      </section>
    </div>

    {history.length > 0 && <section className="card card-pad" style={{ marginTop: 20 }}>
      <SectionHeading title="Historique des consentements" subtitle="Demandes refusées, autorisations révoquées ou expirées" />
      <div className="consent-list">{history.map((grant) => <div className="consent-row consent-row-muted" key={grant.id}>
        <div className="consent-row-head">
          <div className="list-icon blue"><Clock3 size={18} /></div>
          <div><strong>{grant.requesterName}</strong><span>{grant.requesterRole} · {grant.revokedAt ? "révoquée" : grant.status === "refusé" ? "refusée" : "expirée"}</span></div>
        </div>
        <p className="consent-purpose">{grant.requestMessage || grant.purpose}</p>
      </div>)}</div>
    </section>}

    <Modal open={hospitalSharing} onClose={() => setHospitalSharing(false)} title="Autoriser un établissement" subtitle="Accord valable 30 jours, révocable à tout moment.">
      <form className="form-stack" onSubmit={async (event) => {
        event.preventDefault(); setBusy(-3);
        try { await act("patientAuthorizeHospital", { hospitalId: Number(hospitalId), agreed: hospitalAgreed, canViewDocuments: shareDocuments }); setHospitalSharing(false); setHospitalId(""); setHospitalAgreed(false); setShareDocuments(false); } catch { } finally { setBusy(null); }
      }}>
        <label className="field"><span>Établissement *</span><select required value={hospitalId} onChange={(event) => setHospitalId(event.target.value)}><option value="">Sélectionner</option>{data.hospitals.filter((hospital) => hospital.isActive).map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name} · {hospital.city}</option>)}</select></label>
        <p>Cette autorisation enregistre une prise en charge et permet aux professionnels autorisés de cet établissement de consulter les informations créées dans cet établissement. Elle n’autorise pas la modification par défaut ni l’accès aux informations des autres établissements.</p>
        <label className="privacy-checkbox"><input type="checkbox" checked={shareDocuments} onChange={(event) => setShareDocuments(event.target.checked)} /><span>Autoriser aussi la consultation des documents de cet établissement</span></label>
        <label className="privacy-checkbox"><input type="checkbox" required checked={hospitalAgreed} onChange={(event) => setHospitalAgreed(event.target.checked)} /><span>Je donne explicitement mon accord pour cette prise en charge et cet accès.</span></label>
        <button className="btn btn-primary btn-full" disabled={busy === -3 || !hospitalAgreed}>Confirmer mon accord</button>
      </form>
    </Modal>

    <Modal open={sharing} onClose={() => setSharing(false)} title="Autoriser un médecin" subtitle="Cet accord nominatif dure 30 jours ; une prise en charge autorisée dans le même établissement reste nécessaire.">
      <form className="form-stack" onSubmit={grant}>
        <label className="field"><span>Médecin *</span><select value={doctorId} onChange={(event) => setDoctorId(event.target.value)} required><option value="">Sélectionner</option>{data.doctors.filter((doctor) => doctor.status === "actif").map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name} · {doctor.specialty}</option>)}</select></label>
        <label className="field"><span>Motif du partage *</span><input value={purpose} onChange={(event) => setPurpose(event.target.value)} placeholder="Ex. suivi cardiologique" required /></label>
        <label className="privacy-checkbox"><input type="checkbox" checked={doctorCanViewDocs} onChange={(event) => setDoctorCanViewDocs(event.target.checked)} /><span>Autoriser la consultation de mes documents médicaux</span></label>
        <label className="privacy-checkbox"><input type="checkbox" checked={doctorCanModify} onChange={(event) => setDoctorCanModify(event.target.checked)} /><span>Autoriser l’ajout et la modification de comptes rendus cliniques</span></label>
        <button className="btn btn-primary btn-full" disabled={busy === -1}>{busy === -1 ? "Enregistrement..." : "Accorder l’accès"}</button>
      </form>
    </Modal>

    {data.user.role === "admin" && <AdminPrivacyRequests {...props} />}
  </div>;
}

export function AdminPrivacyRequests({ data, act }: ScreenProps) {
  const [filter, setFilter] = useState("toutes");
  const [busy, setBusy] = useState<number | null>(null);
  const pending = data.privacyRequests.filter((item) => item.status === "en attente").length;
  const inProgress = data.privacyRequests.filter((item) => item.status === "en cours").length;
  const list = [...data.privacyRequests]
    .filter((item) => filter === "toutes" || item.status === filter)
    .reverse();

  const updateStatus = async (id: number, status: "en cours" | "traité" | "refusé") => {
    if (status === "refusé" && !window.confirm("Refuser cette demande ? Le patient sera notifié.")) return;
    if (status === "traité" && !window.confirm("Confirmer que cette demande a bien été vérifiée et traitée ?")) return;
    setBusy(id);
    try { await act("reviewPrivacyRequest", { id, status }); } catch { } finally { setBusy(null); }
  };

  return <div>
    <PageHeading eyebrow="PROTECTION DES DONNÉES" title="Droits des patients" subtitle="Examinez et clôturez les demandes d’accès, de rectification, d’opposition ou d’effacement." />
    <div className="privacy-banner admin-privacy-banner"><div className="list-icon mint"><UserCheck size={24} /></div><div><h2>{pending} en attente · {inProgress} en cours</h2><p>Une vérification d’identité et une réponse humaine restent nécessaires avant toute modification des données médicales.</p></div></div>
    <section className="card card-pad">
      <SectionHeading title="Demandes reçues" subtitle="Les actions sont enregistrées dans le journal d’audit" />
      <div className="tabs">
        {[["toutes", "Toutes"], ["en attente", "En attente"], ["en cours", "En cours"], ["traité", "Traitées"], ["refusé", "Refusées"]].map(([key, label]) => (
          <button key={key} className={filter === key ? "active" : ""} onClick={() => setFilter(key)}>{label}</button>
        ))}
      </div>
      {list.length ? list.map((item) => <div className="privacy-request-row" key={item.id}>
        <div className="list-icon blue"><FileText size={18} /></div>
        <div>
          <strong>{data.users.find((user) => user.id === item.patientId)?.fullName || `Patient #${item.patientId}`} · {item.type}</strong>
          <span>{item.message}</span>
          <small>Reçue le {shortDate(item.createdAt)}{item.reviewedAt ? ` · mise à jour le ${shortDate(item.reviewedAt)}` : ""}</small>
        </div>
        <StatusBadge status={item.status} />
        <div className="row-actions">
          {item.status === "en attente" && <button className="btn btn-soft btn-sm" disabled={busy === item.id} onClick={() => updateStatus(item.id, "en cours")}>Prendre en charge</button>}
          {(item.status === "en attente" || item.status === "en cours") && <>
            <button className="btn btn-primary btn-sm" disabled={busy === item.id} onClick={() => updateStatus(item.id, "traité")}>Marquer traitée</button>
            <button className="btn btn-outline btn-sm" disabled={busy === item.id} onClick={() => updateStatus(item.id, "refusé")}>Refuser</button>
          </>}
        </div>
      </div>) : <EmptyState icon={UserCheck} title="Aucune demande" description="Les demandes des patients apparaîtront ici." />}
    </section>
    <div className="record-security-note"><ShieldCheck size={18} />La clôture notifie le patient et consigne votre décision dans le journal d’audit national.</div>
  </div>;
}
