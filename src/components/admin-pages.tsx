"use client";

import { professionalRoleLabels } from "@/lib/professional-roles";
import { useState, type FormEvent } from "react";
import { Activity, AlertCircle, ArrowRight, BadgeCheck, BedDouble, Building2, CalendarDays, Check, CheckCircle2, ChevronRight, ClipboardList, Copy, Download, Droplets, FileBarChart2, FileText, Globe2, HeartPulse, Hospital, Info, LockKeyhole, MapPin, MoreHorizontal, Plus, Search, Settings2, ShieldCheck, Stethoscope, TrendingUp, UserCheck, UserRound, Users, Wallet, X } from "lucide-react";
import { AdminPrivacyRequests } from "@/components/privacy-center";
import { AuditTimeline, Avatar, EmptyState, MetricCard, MiniBars, Modal, PageHeading, SearchField, SectionHeading, StatusBadge, hour, hospitalSelectOptions, longDate, money, shortDate, type ScreenProps } from "@/components/shared";
import { IdentitySearch } from "@/components/identity-search";
import { AdminWorkspaceHome } from "@/components/care-workspace-home";
import { ThemeMenuSwitch } from "@/components/theme-toggle";
import { SearchableSelect } from "@/components/searchable-select";
import type { AccessRequest, Hospital as HospitalType, UserView } from "@/lib/types";
import { copyToClipboard } from "@/lib/clipboard";

export function AdminPage({ page, ...props }: ScreenProps & { page: string }) {
  if (page === "access") return <AdminAccess {...props} />;
  if (page === "users") return <AdminUsers {...props} />;
  if (page === "identity") return <IdentitySearch role={props.data.user.role} act={props.act} toast={props.toast} />;
  if (page === "hospitals") return <AdminHospitals {...props} />;
  if (page === "patients") return <AdminPatients {...props} />;
  if (page === "payments") return <AdminPayments {...props} />;
  if (page === "subscription-payments") return <AdminSubscriptionPayments {...props} />;
  if (page === "statistics") return <AdminStatistics {...props} />;
  if (page === "audit") return <AdminAudit {...props} />;
  if (page === "settings") return <AdminSettings {...props} />;
  if (page === "communication") return <AdminCommunication {...props} />;
  if (page === "privacy") return <AdminPrivacyRequests {...props} />;
  return <AdminWorkspaceHome {...props} />;
}

function AdminAccess({ data, act, toast }: ScreenProps) {
  const [tab, setTab] = useState("en attente");
  const [credentials, setCredentials] = useState<{ email: string; password: string; role?: string } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const requests = [...data.requests].filter((item) => tab === "toutes" || item.status === tab).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const review = async (id: number, decision: "approuvé" | "refusé") => { if (decision === "refusé" && !window.confirm("Refuser cette demande d’accès ?")) return; const request = data.requests.find((item) => item.id === id); if (decision === "approuvé" && (request?.role === "secretary" || (request?.role === "nurse" && request.organization)) && !window.confirm(`Avez-vous vérifié l’identité, la profession et l’affectation de ${request.applicantName} à ${request.organization || "cet établissement"} ? ${request.role === "nurse" ? "Le compte pourra consulter les dossiers autorisés et enregistrer les accords assistés." : "Le compte pourra gérer l’accueil et les rendez-vous sans consulter les dossiers médicaux."}`)) return; setBusy(id); try { const result = await act("reviewAccess", { id, decision, verifiedClinicalStaff: decision === "approuvé" && request?.role === "nurse" && Boolean(request.organization) }); if (result.credentials) setCredentials(result.credentials); } catch { } finally { setBusy(null); } };
  return <div><PageHeading eyebrow="CONTRÔLE D’ACCÈS" title="Demandes d’accès" subtitle="Validez les professionnels et établissements avant leur entrée dans le réseau." /><div className="metrics-grid three"><MetricCard icon={ClipboardList} label="À examiner" value={data.requests.filter((item) => item.status === "en attente").length} sub="Demandes en attente" tone="orange" /><MetricCard icon={CheckCircle2} label="Approuvées" value={data.requests.filter((item) => item.status === "approuvé").length} sub="Accès autorisés" tone="mint" /><MetricCard icon={ShieldCheck} label="Total des demandes" value={data.requests.length} sub="Depuis le lancement" tone="blue" /></div><section className="card card-pad"><SectionHeading title="Demandes des professionnels" subtitle="Vérifiez chaque candidature avec attention" /><div className="tabs">{[["en attente", "En attente"], ["approuvé", "Approuvées"], ["refusé", "Refusées"], ["toutes", "Toutes"]].map(([key, label]) => <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>)}</div>{requests.length ? requests.map((request) => <div className="access-request" key={request.id}><Avatar name={request.applicantName} size={48} /><div className="access-request-main"><div><h3>{request.applicantName}</h3><StatusBadge status={request.status} /></div><p>{request.role === "doctor" ? `Médecin · ${request.specialty || "Spécialité non renseignée"}` : professionalRoleLabels[request.role] || request.role} · {request.organization || "Organisation non renseignée"}</p><span>{request.email} · {request.phone || "Téléphone non renseigné"} · {shortDate(request.createdAt)}{request.licenseNumber ? ` · Licence : ${request.licenseNumber}` : ""}</span></div>{request.status === "en attente" && <div className="access-actions"><button className="btn btn-outline btn-sm" disabled={busy === request.id} onClick={() => review(request.id, "refusé")}><X size={15} />Refuser</button><button className="btn btn-primary btn-sm" disabled={busy === request.id} onClick={() => review(request.id, "approuvé")}><Check size={15} />Approuver</button></div>}</div>) : <EmptyState icon={UserCheck} title="Aucune demande ici" description="Les nouvelles demandes apparaîtront dans cette liste." />}</section><Modal open={Boolean(credentials)} onClose={() => setCredentials(null)} title="Accès créé avec succès" subtitle="Ces informations ne seront affichées qu'une fois."><div className="credentials-box"><div className="auth-security-icon"><LockKeyhole size={25} /></div><p>Transmettez ces identifiants par un canal sécurisé. À la première connexion, le professionnel choisira son mot de passe personnel.</p><div><span>EMAIL</span><strong>{credentials?.email}</strong></div><div><span>MOT DE PASSE TEMPORAIRE</span><strong>{credentials?.password}</strong></div><button className="btn btn-primary btn-full" onClick={() => { copyToClipboard(`Email : ${credentials?.email}\nMot de passe temporaire : ${credentials?.password}`).then((ok) => { if (ok) toast("Identifiants copiés. Partagez-les de manière sécurisée."); }); }}><Copy size={16} />Copier les identifiants</button></div></Modal></div>;
}

function AdminUsers({ data, act, search, toast }: ScreenProps) {
  const [query, setQuery] = useState(search);
  // La recherche du bandeau doit filtrer en direct : on réaligne l'état pendant
  // le rendu quand la valeur globale change (pas d'effet, donc pas de rendu en cascade).
  const [syncedSearch, setSyncedSearch] = useState(search);
  if (search !== syncedSearch) { setSyncedSearch(search); setQuery(search); }
  const [role, setRole] = useState("tous");
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [credentials, setCredentials] = useState<{ email: string; password: string; role?: string } | null>(null);
  const [resetInfo, setResetInfo] = useState<{ email: string; code: string } | null>(null);
  const [detail, setDetail] = useState<UserView | null>(null);
  const [nurseAccount, setNurseAccount] = useState<UserView | null>(null);
  const [nurseHospital, setNurseHospital] = useState("");
  const [form, setForm] = useState({ role: "patient", fullName: "", email: "", phone: "", city: "Cotonou", hospitalId: "", specialty: "", licenseNumber: "", yearsExperience: "0", bloodGroup: "" });
  const users = data.users.filter((user) => (role === "tous" || user.role === role) && `${user.fullName} ${user.email} ${user.npi}`.toLowerCase().includes(query.toLowerCase()));
  const roleLabel: Record<string, string> = { patient: "Patient", médecin: "Médecin", doctor: "Médecin", hospital: "Hôpital", nurse: "Infirmier / infirmière", pharmacist: "Pharmacien / pharmacienne", midwife: "Sage-femme", secretary: "Secrétariat médical", admin: "Administrateur" };
  const doctorOf = (userId: number) => data.doctors.find((doctor) => doctor.userId === userId);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true);
    try {
      const result = await act("createUser", { ...form, hospitalId: form.hospitalId ? Number(form.hospitalId) : undefined, yearsExperience: Number(form.yearsExperience) || 0 });
      if (result.credentials) setCredentials(result.credentials);
      setCreateOpen(false);
      setForm({ role: "patient", fullName: "", email: "", phone: "", city: "Cotonou", hospitalId: "", specialty: "", licenseNumber: "", yearsExperience: "0", bloodGroup: "" });
    } catch { } finally { setSaving(false); }
  };
  const run = async (id: number, action: string, payload: Record<string, unknown>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(id);
    try { await act(action, { id, ...payload }); } catch { } finally { setBusy(null); }
  };
  const doctorStatusLabel = (status?: string) => status === "actif" ? "actif" : status === "suspendu" ? "suspendu" : "inactif";
  return <div><PageHeading eyebrow="RÉSEAU BTCsanté+" title="Utilisateurs" subtitle="Créez, suspendez et supervisez les comptes de la plateforme." action={<button className="btn btn-primary" onClick={() => setCreateOpen(true)}><Plus size={17} />Créer un compte</button>} />
    <div className="metrics-grid three"><MetricCard icon={Users} label="Tous les comptes" value={data.users.length} sub="Sur la plateforme" tone="blue" /><MetricCard icon={UserRound} label="Patients" value={data.users.filter((user) => user.role === "patient").length} sub="Dossiers actifs" tone="mint" /><MetricCard icon={Stethoscope} label="Professionnels" value={data.users.filter((user) => ["doctor", "hospital", "nurse", "pharmacist", "midwife", "secretary"].includes(user.role)).length} sub="Comptes professionnels et établissements" tone="purple" /></div>
    <section className="card card-pad"><div className="section-heading"><div><h2>Comptes utilisateurs</h2><p>{users.length} utilisateur{users.length > 1 ? "s" : ""}</p></div><div className="table-filters"><SearchField value={query} onChange={setQuery} placeholder="Nom, email ou NPI..." /><select value={role} onChange={(event) => setRole(event.target.value)}><option value="tous">Tous les rôles</option><option value="patient">Patients</option><option value="doctor">Médecins</option><option value="hospital">Hôpitaux</option><option value="nurse">Infirmiers</option><option value="pharmacist">Pharmaciens</option><option value="midwife">Sages-femmes</option><option value="secretary">Secrétariat</option><option value="admin">Administrateurs</option></select></div></div>
      <div className="table-wrap"><table className="data-table"><thead><tr><th scope="col">UTILISATEUR</th><th scope="col">RÔLE</th><th scope="col">NPI / ÉTABLISSEMENT</th><th scope="col">INSCRIPTION</th><th scope="col">STATUT</th><th scope="col">MODÉRATION</th></tr></thead><tbody>{users.map((user) => {
        const doctor = doctorOf(user.id);
        const isSelf = user.id === data.user.id;
        const suspended = doctor ? doctor.status !== "actif" : false;
        return <tr key={user.id}><td><div className="table-primary"><Avatar name={user.fullName} size={38} /><div><strong>{user.fullName}</strong><small>{user.email}</small></div></div></td>
          <td><span className="role-pill">{roleLabel[user.role] || user.role}</span></td>
          <td><span className="mono-text">{user.npi || data.hospitals.find((hospital) => hospital.id === user.hospitalId)?.shortName || "—"}</span></td>
          <td>{shortDate(user.createdAt)}</td>
          <td><StatusBadge status={doctor ? doctorStatusLabel(doctor.status) : user.isActive ? "actif" : "inactif"} /></td>
          <td><div className="row-actions">
            <button className="btn btn-outline btn-sm" onClick={() => setDetail(user)}>Profil</button>
            <button className="btn btn-soft btn-sm" disabled={busy === user.id} title="Émettre un code de réinitialisation" onClick={async () => { setBusy(user.id); try { const res = await act("issuePasswordReset", { userId: user.id }); if (res && (res as Record<string, unknown>).code) setResetInfo({ email: user.email, code: String((res as Record<string, unknown>).code) }); } catch { } finally { setBusy(null); } }}>Code MDP</button>
            {user.role === "nurse" && <button className="btn btn-outline btn-sm" disabled={busy === user.id} onClick={() => { setNurseAccount(user); setNurseHospital(user.hospitalId ? String(user.hospitalId) : ""); }}>{user.careAccessVerified ? "Gérer accès infirmier" : "Vérifier accès infirmier"}</button>}
            {doctor && <button className={`btn ${suspended ? "btn-primary" : "btn-outline"} btn-sm`} disabled={busy === user.id} onClick={() => run(user.id, "setDoctorStatus", { status: suspended ? "actif" : "suspendu" }, suspended ? "Réactiver ce médecin ?" : "Suspendre ce médecin ? Ses sessions seront révoquées immédiatement et il ne sera plus réservable.")}>{suspended ? "Réactiver" : "Suspendre"}</button>}
            {!doctor && !isSelf && user.role !== "admin" && <button className="btn btn-outline btn-sm" disabled={busy === user.id} onClick={() => run(user.id, "toggleUser", {}, `${user.isActive ? "Désactiver" : "Activer"} ce compte ?`)}>{user.isActive ? "Désactiver" : "Activer"}</button>}
            {!isSelf && user.role !== "admin" && <button className="btn btn-danger btn-sm" disabled={busy === user.id} onClick={() => run(user.id, "deleteAccount", {}, `Supprimer définitivement le compte de ${user.fullName} ?\n\nLe journal d'audit est conservé. La suppression est refusée si le compte porte des données cliniques ou des écritures financières.`)}>Supprimer</button>}
          </div></td></tr>;
      })}</tbody></table>{!users.length && <EmptyState icon={Users} title="Aucun utilisateur trouvé" description="Créez les comptes manuellement depuis le bouton ci-dessus." />}</div>
    </section>
    <Modal open={Boolean(nurseAccount)} onClose={() => setNurseAccount(null)} title="Accès infirmier" subtitle="Vérifiez l’identité, la profession et l’affectation avant toute autorisation.">
      <form className="form-stack" onSubmit={async (event) => {
        event.preventDefault(); if (!nurseAccount || !nurseHospital) return;
        if (!window.confirm(`Confirmez-vous avoir vérifié l’identité, la profession et l’affectation de ${nurseAccount.fullName} à l’établissement choisi ? Le compte pourra consulter les dossiers autorisés en lecture seule.`)) return;
        setSaving(true); try { await act("setNurseCareAccess", { userId: nurseAccount.id, hospitalId: Number(nurseHospital), enabled: true, verifiedClinicalStaff: true }); setNurseAccount(null); } catch { } finally { setSaving(false); }
      }}>
        <p className="form-help">L’activation ou le retrait ferme les sessions du compte concerné. Les comptes précédemment limités ne reçoivent aucun accès clinique automatiquement.</p>
        <label className="field"><span>Établissement actif</span><select required value={nurseHospital} onChange={(event) => setNurseHospital(event.target.value)}><option value="">Sélectionner</option>{data.hospitals.filter((hospital) => hospital.isActive).map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}</select></label>
        <button className="btn btn-primary" disabled={saving || !nurseHospital}>Confirmer la vérification</button>
        {nurseAccount?.careAccessVerified && <button className="btn btn-outline" type="button" disabled={saving} onClick={async () => { if (!window.confirm("Retirer l’accès infirmier et déconnecter ce compte ?")) return; setSaving(true); try { await act("setNurseCareAccess", { userId: nurseAccount.id, enabled: false }); setNurseAccount(null); } catch { } finally { setSaving(false); } }}>Retirer l’accès infirmier</button>}
      </form>
    </Modal>
    <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Créer un compte" subtitle="Un mot de passe temporaire sera généré et affiché une seule fois." size="medium"><form className="form-stack" onSubmit={submit}><label className="field"><span>Rôle</span><select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value="patient">Patient</option><option value="doctor">Médecin</option><option value="hospital">Compte établissement</option></select></label><div className="form-grid"><label className="field"><span>Nom complet *</span><input value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} required /></label><label className="field"><span>Téléphone *</span><input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} required /></label></div><label className="field"><span>Email *</span><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label><label className="field"><span>Ville</span><input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></label>{(form.role === "doctor" || form.role === "hospital") && <label className="field"><span>Établissement *</span><SearchableSelect value={form.hospitalId} onChange={(hospitalId) => setForm({ ...form, hospitalId })} options={hospitalSelectOptions(data, true)} /></label>}{form.role === "doctor" && <><div className="form-grid"><label className="field"><span>Spécialité *</span><input value={form.specialty} onChange={(event) => setForm({ ...form, specialty: event.target.value })} required /></label><label className="field"><span>Numéro d’ordre *</span><input value={form.licenseNumber} onChange={(event) => setForm({ ...form, licenseNumber: event.target.value })} required /></label></div><label className="field"><span>Années d’expérience</span><input type="number" min={0} value={form.yearsExperience} onChange={(event) => setForm({ ...form, yearsExperience: event.target.value })} /></label></>}{form.role === "patient" && <label className="field"><span>Groupe sanguin</span><select value={form.bloodGroup} onChange={(event) => setForm({ ...form, bloodGroup: event.target.value })}><option value="">Non renseigné</option>{["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((group) => <option key={group}>{group}</option>)}</select></label>}<button className="btn btn-primary btn-full" disabled={saving}>{saving ? "Création..." : "Créer le compte"}<ArrowRight size={17} /></button></form></Modal>
    <Modal open={Boolean(credentials)} onClose={() => setCredentials(null)} title="Compte créé" subtitle="Transmettez ces identifiants par un canal sécurisé."><div className="credentials-box"><div className="auth-security-icon"><LockKeyhole size={25} /></div><div><span>EMAIL</span><strong>{credentials?.email}</strong></div><div><span>MOT DE PASSE TEMPORAIRE</span><strong>{credentials?.password}</strong></div><p className="form-help">Le titulaire devra changer ce mot de passe à la première connexion.</p><button className="btn btn-primary btn-full" onClick={() => { copyToClipboard(`Email : ${credentials?.email}\nMot de passe temporaire : ${credentials?.password}`).then((ok) => { if (ok) toast("Identifiants copiés."); }); }}><Copy size={16} />Copier</button></div></Modal>
    <Modal open={Boolean(resetInfo)} onClose={() => setResetInfo(null)} title="Code de réinitialisation" subtitle="Transmettez ce code après vérification d’identité."><div className="credentials-box"><div className="auth-security-icon"><LockKeyhole size={25} /></div><div><span>COMPTE CONCERNÉ</span><strong>{resetInfo?.email}</strong></div><div><span>CODE À USAGE UNIQUE (30 MINUTES)</span><strong className="otp-code">{resetInfo?.code}</strong></div><p className="form-help">Le titulaire saisira ce code sur la page /reinitialiser pour définir son nouveau mot de passe.</p><button className="btn btn-primary btn-full" onClick={() => { copyToClipboard(resetInfo?.code || "").then((ok) => { if (ok) toast("Code de réinitialisation copié."); }); }}><Copy size={16} />Copier le code</button></div></Modal>
    <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title="Fiche administrative" subtitle="Aucune donnée médicale n’est affichée ici." size="medium">{detail && <div><div className="settings-avatar-row"><Avatar name={detail.fullName} size={55} /><div><strong>{detail.fullName}</strong><span>{roleLabel[detail.role]} · {detail.npi || "Sans NPI"}</span></div></div><div className="profile-details"><div><span>Email</span><strong>{detail.email}</strong></div><div><span>Téléphone</span><strong>{detail.phone || "—"}</strong></div><div><span>Ville</span><strong>{detail.city || "—"}</strong></div><div><span>Établissement</span><strong>{data.hospitals.find((hospital) => hospital.id === detail.hospitalId)?.shortName || "—"}</strong></div><div><span>Compte créé</span><strong>{shortDate(detail.createdAt)}</strong></div><div><span>Mot de passe</span><strong>{detail.mustChangePassword ? "Temporaire" : "Personnel"}</strong></div></div>{doctorOf(detail.id) && <div className="profile-details"><div><span>Spécialité</span><strong>{doctorOf(detail.id)?.specialty}</strong></div><div><span>Numéro d’ordre</span><strong>{doctorOf(detail.id)?.licenseNumber}</strong></div><div><span>Statut clinique</span><strong>{doctorStatusLabel(doctorOf(detail.id)?.status)}</strong></div><div><span>Expérience</span><strong>{doctorOf(detail.id)?.yearsExperience} an(s)</strong></div></div>}<p className="form-help">Les observations, ordonnances et résultats restent hors de portée de l’administration : l’accès clinique exige le consentement du patient.</p></div>}</Modal>
  </div>;
}

function AdminCommunication({ data, act }: ScreenProps) {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState("all");
  const [category, setCategory] = useState("annonce");
  const [publicAnnouncement, setPublicAnnouncement] = useState(false);
  const [sending, setSending] = useState(false);
  const [last, setLast] = useState<number | null>(null);
  const counts: Record<string, number> = {
    all: data.users.filter((user) => user.isActive).length,
    patient: data.users.filter((user) => user.isActive && user.role === "patient").length,
    doctor: data.users.filter((user) => user.isActive && user.role === "doctor").length,
    hospital: data.users.filter((user) => user.isActive && user.role === "hospital").length,
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true);
    try {
      const result = await act("sendNotification", { title, message, audience, category, publicAnnouncement });
      const recipients = Number((result as Record<string, unknown>).recipients) || 0;
      setLast(recipients);
      setTitle(""); setMessage(""); setPublicAnnouncement(false);
    } catch { } finally { setSending(false); }
  };
  const sent = [...data.notifications].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return <div><PageHeading eyebrow="COMMUNICATION" title="Notifications" subtitle="Diffusez une annonce officielle à un segment du réseau." />
    <div className="metrics-grid three"><MetricCard icon={Users} label="Destinataires actifs" value={counts.all} sub="Tous rôles confondus" tone="blue" /><MetricCard icon={UserRound} label="Patients" value={counts.patient} sub="Comptes actifs" tone="mint" /><MetricCard icon={Stethoscope} label="Professionnels" value={counts.doctor + counts.hospital} sub="Médecins et établissements" tone="purple" /></div>
    <div className="dashboard-columns">
      <section className="card card-pad"><SectionHeading title="Nouvelle annonce" subtitle="Le message apparaît dans la cloche de chaque destinataire." />
        <form className="form-stack" onSubmit={submit}>
          <label className="field"><span>Audience *</span><select value={audience} onChange={(event) => setAudience(event.target.value)}><option value="all">Tout le réseau ({counts.all})</option><option value="patient">Patients uniquement ({counts.patient})</option><option value="doctor">Médecins uniquement ({counts.doctor})</option><option value="hospital">Établissements uniquement ({counts.hospital})</option></select></label>
          <label className="field"><span>Catégorie *</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option value="annonce">Annonce</option><option value="securite">Sécurité</option><option value="maintenance">Maintenance</option><option value="info">Information</option></select></label>
          <label className="field"><span>Titre *</span><input value={title} onChange={(event) => setTitle(event.target.value)} minLength={3} maxLength={180} placeholder="Ex. Campagne de vaccination" required /></label>
          <label className="field"><span>Message *</span><textarea value={message} onChange={(event) => setMessage(event.target.value)} minLength={5} maxLength={900} rows={5} placeholder="Décrivez l’annonce en 900 caractères maximum." required /></label>
          {audience === "all" && <label className="privacy-checkbox"><input type="checkbox" checked={publicAnnouncement} onChange={(event) => setPublicAnnouncement(event.target.checked)} /><span>Envoyer aussi cette annonce aux appareils sans compte. Le titre et le message seront visibles sur leur écran : ne saisissez aucune donnée personnelle ou médicale.</span></label>}
          <button className="btn btn-primary" disabled={sending || (!counts[audience] && !(audience === "all" && publicAnnouncement))}>{sending ? "Envoi..." : `Envoyer à ${counts[audience]} destinataire(s)`}</button>
          {!counts[audience] && !(audience === "all" && publicAnnouncement) && <p className="form-help">Aucun compte actif dans cette audience : choisissez un autre segment.</p>}
        </form>
        {last !== null && <div className="audit-intro"><CheckCircle2 size={22} /><div><strong>Annonce diffusée</strong><p>{last} compte(s) ont une notification enregistrée. La livraison push dépend du navigateur et du réseau.</p></div></div>}
      </section>
      <div className="settings-side">
        <div className="card card-pad"><SectionHeading title="Mes notifications admin" subtitle="Copie des alertes reçues" />
          {sent.length ? sent.slice(0, 6).map((item) => <div className="network-row" key={item.id}><div className="list-icon blue"><Info size={17} /></div><div><strong>{item.title}</strong><span>{item.message}</span></div></div>) : <EmptyState icon={Info} title="Aucune notification" description="Les alertes adressées à l’administration apparaîtront ici." />}
        </div>
        <div className="card card-pad"><SectionHeading title="Bonnes pratiques" /><div className="audit-intro"><ShieldCheck size={22} /><div><strong>Aucune donnée de santé</strong><p>Une annonce ne doit jamais nommer un patient, contenir un diagnostic, un résultat d’examen ou une posologie nominative. Chaque diffusion est journalisée.</p></div></div></div>
      </div>
    </div>
  </div>;
}

function AdminHospitals({ data, act, toast }: ScreenProps) {
  // 255 établissements importés : sans filtre ni pagination, la page dépassait
  // 43 000 px de haut et devenait inutilisable.
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("all");
  const [page, setPage] = useState(0);
  const pageSize = 24;
  const cities = [...new Set(data.hospitals.map((hospital) => hospital.city))].sort((a, b) => a.localeCompare(b, "fr"));
  const filtered = data.hospitals.filter((hospital) => {
    const matchesCity = city === "all" || hospital.city === city;
    const haystack = `${hospital.name} ${hospital.shortName} ${hospital.city} ${hospital.type}`.toLowerCase();
    return matchesCity && (!query || haystack.includes(query.toLowerCase()));
  });
  const visible = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const [selected, setSelected] = useState<HospitalType | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [credentials, setCredentials] = useState<{ email: string; password: string; role?: string; emailSent: boolean; hospitalName: string } | null>(null);
  const initialForm = { name: "", shortName: "", city: "", address: "", phone: "", type: "Hôpital public", latitude: "", longitude: "", bedsTotal: "0", accountFullName: "", accountEmail: "", accountPhone: "" };
  const [form, setForm] = useState(initialForm);
  const [edit, setEdit] = useState<{ id: number; name: string; shortName: string; city: string; address: string; phone: string; type: string; latitude: string; longitude: string; bedsTotal: string; bedsOccupied: string } | null>(null);
  const openEdit = (hospital: HospitalType) => setEdit({ id: hospital.id, name: hospital.name, shortName: hospital.shortName, city: hospital.city, address: hospital.address, phone: hospital.phone, type: hospital.type, latitude: String(hospital.latitude), longitude: String(hospital.longitude), bedsTotal: String(hospital.bedsTotal), bedsOccupied: String(hospital.bedsOccupied) });
  const saveEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!edit) return;
    setSaving(true);
    try {
      await act("updateHospital", { ...edit, latitude: Number(edit.latitude), longitude: Number(edit.longitude), bedsTotal: Number(edit.bedsTotal), bedsOccupied: Number(edit.bedsOccupied) });
      setEdit(null);
    } catch { } finally { setSaving(false); }
  };
  const toggleOpen = async (hospital: HospitalType) => {
    const staffCount = data.users.filter((member) => member.hospitalId === hospital.id).length;
    if (hospital.isActive) {
      if (!window.confirm("Désactiver " + hospital.shortName + " ?\n\n" + staffCount + " compte(s) rattaché(s) seront désactivés et déconnectés immédiatement.")) return;
    } else {
      if (!window.confirm("Réactiver " + hospital.shortName + " ?\n\nLes " + staffCount + " compte(s) rattaché(s) retrouveront leur accès.")) return;
    }
    setBusy(hospital.id);
    try { await act("toggleHospital", { id: hospital.id, restoreStaff: !hospital.isActive }); } catch { } finally { setBusy(null); }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true);
    try {
      const result = await act("createHospitalWithAccount", { ...form, latitude: Number(form.latitude), longitude: Number(form.longitude), bedsTotal: Number(form.bedsTotal) || 0 });
      if (result.credentials) {
        setCredentials({
          ...result.credentials,
          emailSent: result.emailSent === true,
          hospitalName: form.shortName,
        });
      }
      setCreateOpen(false);
      setForm(initialForm);
    } catch { } finally { setSaving(false); }
  };
  return <div><PageHeading eyebrow="RÉSEAU DE SOINS" title="Établissements" subtitle="Ajoutez les hôpitaux et cliniques du réseau." action={<button className="btn btn-primary" onClick={() => setCreateOpen(true)}><Plus size={17} />Ajouter un établissement</button>} /><div className="metrics-grid three"><MetricCard icon={Hospital} label="Établissements" value={data.hospitals.length} sub="Membres du réseau" tone="mint" /><MetricCard icon={BedDouble} label="Capacité totale" value={data.hospitals.reduce((sum, item) => sum + item.bedsTotal, 0)} sub="Lits dans le réseau" tone="blue" /><MetricCard icon={Stethoscope} label="Médecins affiliés" value={data.doctors.length} sub="Professionnels actifs" tone="purple" /></div><div className="hospital-toolbar"><div className="search-field"><Search size={16} /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Rechercher un établissement ou une ville..." aria-label="Rechercher un établissement" /></div><select value={city} onChange={(event) => { setCity(event.target.value); setPage(0); }} aria-label="Filtrer par ville"><option value="all">Toutes les villes ({data.hospitals.length})</option>{cities.map((item) => <option key={item} value={item}>{item} ({data.hospitals.filter((hospital) => hospital.city === item).length})</option>)}</select></div>
    {data.hospitals.length ? (filtered.length ? <><div className="hospital-cards">{visible.map((hospital) => <button className="card hospital-network-card" key={hospital.id} onClick={() => setSelected(hospital)}><div className="hospital-network-top"><div className="list-icon mint"><Building2 size={23} /></div><StatusBadge status={hospital.isActive ? "actif" : "inactif"} /></div><h3>{hospital.shortName}</h3>{hospital.name !== hospital.shortName && <p>{hospital.name}</p>}<span><MapPin size={15} />{hospital.city} · {hospital.type}</span><div className="hospital-network-footer"><div><strong>{data.doctors.filter((doctor) => doctor.hospitalId === hospital.id).length}</strong><small>Médecins</small></div><div><strong>{hospital.bedsTotal}</strong><small>Lits</small></div><div><strong>{hospital.bedsTotal ? Math.round(hospital.bedsOccupied / hospital.bedsTotal * 100) : 0}%</strong><small>Occupation</small></div></div><div className="text-link">Voir les détails <ArrowRight size={15} /></div></button>)}</div>
      {filtered.length > pageSize && <div className="location-pagination"><span>{page * pageSize + 1}–{Math.min((page + 1) * pageSize, filtered.length)} sur {filtered.length}</span><button className="btn btn-outline btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Précédent</button><button className="btn btn-outline btn-sm" disabled={(page + 1) * pageSize >= filtered.length} onClick={() => setPage(page + 1)}>Suivant</button></div>}
    </> : <EmptyState icon={Hospital} title="Aucun établissement trouvé" description="Aucun établissement ne correspond à cette recherche." />) : <EmptyState icon={Hospital} title="Aucun établissement" description="Ajoutez un premier établissement pour pouvoir créer des comptes médecins et hôpitaux." />}
    <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Ajouter un établissement" subtitle="La fiche de l’établissement et le compte de son responsable seront créés ensemble." size="medium">
      <form className="form-stack" onSubmit={submit}>
        <label className="field"><span>Nom complet de l’établissement *</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
        <div className="form-grid">
          <label className="field"><span>Sigle / nom court *</span><input value={form.shortName} onChange={(event) => setForm({ ...form, shortName: event.target.value })} required /></label>
          <label className="field"><span>Type</span><select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}><option>Hôpital public</option><option>Hôpital privé</option><option>Clinique privée</option><option>Centre de santé</option><option>Hôpital universitaire</option></select></label>
        </div>
        <div className="form-grid">
          <label className="field"><span>Ville *</span><input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} required /></label>
          <label className="field"><span>Téléphone de l’établissement *</span><input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} required /></label>
        </div>
        <label className="field"><span>Adresse *</span><input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} required /></label>
        <div className="form-grid">
          <label className="field"><span>Latitude *</span><input type="number" step="any" value={form.latitude} onChange={(event) => setForm({ ...form, latitude: event.target.value })} required /></label>
          <label className="field"><span>Longitude *</span><input type="number" step="any" value={form.longitude} onChange={(event) => setForm({ ...form, longitude: event.target.value })} required /></label>
        </div>
        <label className="field"><span>Capacité en lits</span><input type="number" min={0} value={form.bedsTotal} onChange={(event) => setForm({ ...form, bedsTotal: event.target.value })} /></label>
        <SectionHeading title="Compte du responsable" subtitle="Un mot de passe temporaire sera généré et à changer à la première connexion." />
        <div className="form-grid">
          <label className="field"><span>Nom du responsable *</span><input value={form.accountFullName} onChange={(event) => setForm({ ...form, accountFullName: event.target.value })} required /></label>
          <label className="field"><span>Téléphone du responsable *</span><input type="tel" value={form.accountPhone} onChange={(event) => setForm({ ...form, accountPhone: event.target.value })} required /></label>
        </div>
        <label className="field"><span>E-mail de connexion *</span><input type="email" value={form.accountEmail} onChange={(event) => setForm({ ...form, accountEmail: event.target.value })} required /></label>
        <button className="btn btn-primary btn-full" disabled={saving}>{saving ? "Création..." : "Créer l’établissement et son compte"}<ArrowRight size={17} /></button>
      </form>
    </Modal>
    <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.shortName || "Établissement"} subtitle={selected?.name} size="medium">{selected && <div className="hospital-modal-detail"><div className="profile-details"><div><span>Type</span><strong>{selected.type}</strong></div><div><span>Ville</span><strong>{selected.city}</strong></div><div><span>Adresse</span><strong>{selected.address}</strong></div><div><span>Téléphone</span><strong>{selected.phone}</strong></div><div><span>Capacité</span><strong>{selected.bedsOccupied} / {selected.bedsTotal} lits</strong></div><div><span>Médecins</span><strong>{data.doctors.filter((doctor) => doctor.hospitalId === selected.id).length}</strong></div></div><h3>Professionnels affiliés</h3>{data.doctors.filter((doctor) => doctor.hospitalId === selected.id).length ? data.doctors.filter((doctor) => doctor.hospitalId === selected.id).map((doctor) => <div className="network-row" key={doctor.id}><Avatar name={doctor.name} size={35} /><div><strong>{doctor.name}</strong><span>{doctor.specialty}</span></div><StatusBadge status={doctor.status} /></div>) : <p className="form-help">Aucun médecin affilié pour l’instant.</p>}<div className="row-actions" style={{ marginTop: 12 }}><button className="btn btn-primary btn-sm" onClick={() => { openEdit(selected); setSelected(null); }}>Modifier la fiche</button><button className="btn btn-outline btn-sm" disabled={busy === selected.id} onClick={() => toggleOpen(selected)}>{selected.isActive ? "Désactiver" : "Réactiver"}</button><button className="btn btn-outline btn-sm" onClick={() => setSelected(null)}>Fermer</button></div></div>}</Modal>
    <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title="Modifier l’établissement" subtitle="Ces changements sont visibles immédiatement dans le réseau." size="medium">{edit && <form className="form-stack" onSubmit={saveEdit}>
      <label className="field"><span>Nom complet *</span><input value={edit.name} onChange={(event) => setEdit({ ...edit, name: event.target.value })} required /></label>
      <div className="form-grid"><label className="field"><span>Sigle *</span><input value={edit.shortName} onChange={(event) => setEdit({ ...edit, shortName: event.target.value })} required /></label><label className="field"><span>Type</span><select value={edit.type} onChange={(event) => setEdit({ ...edit, type: event.target.value })}><option>Hôpital public</option><option>Hôpital privé</option><option>Clinique privée</option><option>Centre de santé</option><option>Hôpital universitaire</option></select></label></div>
      <div className="form-grid"><label className="field"><span>Ville *</span><input value={edit.city} onChange={(event) => setEdit({ ...edit, city: event.target.value })} required /></label><label className="field"><span>Téléphone *</span><input value={edit.phone} onChange={(event) => setEdit({ ...edit, phone: event.target.value })} required /></label></div>
      <label className="field"><span>Adresse *</span><input value={edit.address} onChange={(event) => setEdit({ ...edit, address: event.target.value })} required /></label>
      <div className="form-grid"><label className="field"><span>Latitude *</span><input type="number" step="any" value={edit.latitude} onChange={(event) => setEdit({ ...edit, latitude: event.target.value })} required /></label><label className="field"><span>Longitude *</span><input type="number" step="any" value={edit.longitude} onChange={(event) => setEdit({ ...edit, longitude: event.target.value })} required /></label></div>
      <div className="form-grid"><label className="field"><span>Lits totaux</span><input type="number" min={0} value={edit.bedsTotal} onChange={(event) => setEdit({ ...edit, bedsTotal: event.target.value })} /></label><label className="field"><span>Lits occupés</span><input type="number" min={0} value={edit.bedsOccupied} onChange={(event) => setEdit({ ...edit, bedsOccupied: event.target.value })} /></label></div>
      <button className="btn btn-primary btn-full" disabled={saving}>{saving ? "Enregistrement..." : "Enregistrer les modifications"}</button>
    </form>}</Modal>
    <Modal open={Boolean(credentials)} onClose={() => setCredentials(null)} title="Établissement créé" subtitle={credentials?.emailSent ? "Le compte de l’établissement et ses identifiants ont été envoyés par e-mail." : "Établissement et compte créés. Remettez le mot de passe au responsable par un canal sécurisé."}>
      <div className="credentials-box">
        <div className="auth-security-icon"><LockKeyhole size={25} /></div>
        <div><span>ÉTABLISSEMENT</span><strong>{credentials?.hospitalName}</strong></div>
        <div><span>E-MAIL DE CONNEXION</span><strong>{credentials?.email}</strong></div>
        {!credentials?.emailSent && <div><span>MOT DE PASSE TEMPORAIRE</span><strong>{credentials?.password}</strong></div>}
        <p className="form-help">Le responsable devra changer ce mot de passe à la première connexion.</p>
        {!credentials?.emailSent && <button className="btn btn-primary btn-full" onClick={() => { copyToClipboard(`Établissement : ${credentials?.hospitalName}\nEmail : ${credentials?.email}\nMot de passe temporaire : ${credentials?.password}`).then((ok) => { if (ok) toast("Identifiants copiés."); }); }}><Copy size={16} />Copier les identifiants</button>}
      </div>
    </Modal>
  </div>;
}

function AdminPatients({ data, search }: ScreenProps) {
  const [query, setQuery] = useState(search);
  const [syncedSearch, setSyncedSearch] = useState(search);
  if (search !== syncedSearch) { setSyncedSearch(search); setQuery(search); }
  const [selected, setSelected] = useState<UserView | null>(null);
  const patients = data.users.filter((user) => user.role === "patient" && `${user.fullName} ${user.npi} ${user.email}`.toLowerCase().includes(query.toLowerCase()));
  return <div><PageHeading eyebrow="IDENTITÉS SANTÉ" title="Patients du réseau" subtitle="Consultez les profils administratifs, sans exposer les données médicales confidentielles." /><section className="card card-pad"><div className="section-heading"><div><h2>Annuaire des patients</h2><p>{patients.length} patient{patients.length > 1 ? "s" : ""} inscrit{patients.length > 1 ? "s" : ""}</p></div><SearchField value={query} onChange={setQuery} placeholder="Rechercher un patient..." /></div><div className="table-wrap"><table className="data-table"><thead><tr><th scope="col">PATIENT</th><th scope="col">NPI</th><th scope="col">VILLE</th><th scope="col">RENDEZ-VOUS</th><th scope="col">STATUT</th><th scope="col"></th></tr></thead><tbody>{patients.map((patient) => <tr key={patient.id}><td><div className="table-primary"><Avatar name={patient.fullName} size={38} /><div><strong>{patient.fullName}</strong><small>{patient.email}</small></div></div></td><td><span className="mono-text">{patient.npi}</span></td><td>{patient.city}</td><td>{data.appointments.filter((item) => item.patientId === patient.id).length}</td><td><StatusBadge status={patient.isActive ? "actif" : "inactif"} /></td><td><button className="btn btn-outline btn-sm" onClick={() => setSelected(patient)}>Profil</button></td></tr>)}</tbody></table></div></section><Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="Profil administratif" subtitle="Les données médicales ne sont pas affichées ici."><div className="settings-avatar-row"><Avatar name={selected?.fullName || "Patient"} size={55} /><div><strong>{selected?.fullName}</strong><span>{selected?.npi}</span></div></div><div className="profile-details"><div><span>Email</span><strong>{selected?.email}</strong></div><div><span>Téléphone</span><strong>{selected?.phone || "—"}</strong></div><div><span>Ville</span><strong>{selected?.city || "—"}</strong></div><div><span>Compte créé</span><strong>{selected ? shortDate(selected.createdAt) : "—"}</strong></div></div></Modal></div>;
}

function AdminPayments({ data }: ScreenProps) {
  const [tab, setTab] = useState<"toutes" | "attente" | "payees">("toutes");
  const [query, setQuery] = useState("");
  const paid = data.payments.filter((item) => item.status === "payé");
  const pending = data.payments.filter((item) => item.status !== "payé");
  const filtered = [...data.payments]
    .filter((item) => tab === "toutes" || (tab === "attente" ? item.status !== "payé" : item.status === "payé"))
    .filter((item) => {
      if (!query.trim()) return true;
      const patient = data.users.find((u) => u.id === item.patientId);
      const hospital = data.hospitals.find((h) => h.id === item.hospitalId);
      return `${patient?.fullName || ""} ${hospital?.shortName || ""} ${item.title} ${item.reference || ""} ${item.provider || ""}`.toLowerCase().includes(query.toLowerCase());
    })
    .reverse();

  return <div>
    <PageHeading eyebrow="SUPERVISION FINANCIÈRE" title="Paiements du réseau" subtitle="Suivez les transactions de tous les établissements connectés." action={<a className="btn btn-primary" href="/api/export/csv?kind=paiements"><Download size={17} />Exporter en CSV</a>} />
    <div className="metrics-grid three">
      <MetricCard icon={Wallet} label="Volume réglé" value={money(paid.reduce((sum, item) => sum + item.amount, 0))} sub="Transactions validées" tone="mint" />
      <MetricCard icon={Activity} label="Transactions" value={data.payments.length} sub="Tous établissements" tone="blue" />
      <MetricCard icon={FileText} label="En attente" value={pending.length} sub={money(pending.reduce((sum, item) => sum + item.amount, 0))} tone="orange" />
    </div>
    <section className="card card-pad">
      <div className="section-heading">
        <div><h2>Toutes les transactions</h2><p>Vue nationale des paiements ({filtered.length} affichée{filtered.length > 1 ? "s" : ""})</p></div>
        <SearchField value={query} onChange={setQuery} placeholder="Patient, hôpital, libellé..." />
      </div>
      <div className="tabs">
        {([["toutes", `Toutes (${data.payments.length})`], ["attente", `En attente (${pending.length})`], ["payees", `Payées (${paid.length})`]] as const).map(([key, label]) => (
          <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      <div className="table-wrap"><table className="data-table"><thead><tr><th scope="col">PATIENT</th><th scope="col">ÉTABLISSEMENT</th><th scope="col">DESCRIPTION</th><th scope="col">MONTANT</th><th scope="col">MODE / RÉF.</th><th scope="col">DATE</th><th scope="col">STATUT</th></tr></thead><tbody>{filtered.map((payment) => <tr key={payment.id}><td><strong>{data.users.find((user) => user.id === payment.patientId)?.fullName || "Patient"}</strong></td><td>{data.hospitals.find((hospital) => hospital.id === payment.hospitalId)?.shortName || "—"}</td><td>{payment.title}</td><td><strong>{money(payment.amount)}</strong></td><td>{payment.provider ? `${payment.provider}${payment.reference ? ` · ${payment.reference}` : ""}` : "—"}</td><td>{shortDate(payment.createdAt)}</td><td><StatusBadge status={payment.status} /></td></tr>)}</tbody></table>{!filtered.length && <EmptyState icon={Wallet} title="Aucune transaction trouvée" />}</div>
    </section>
  </div>;
}

function AdminSubscriptionPayments({ data, act }: ScreenProps) {
  const [busy, setBusy] = useState<number | null>(null);
  const [accountSearch, setAccountSearch] = useState("");
  const [paymentSearch, setPaymentSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("tous");
  const [accountPage, setAccountPage] = useState(0);
  const [paymentPage, setPaymentPage] = useState(0);
  const pending = data.subscriptionPayments.filter((item) => item.status === "en attente");
  const now = new Date(data.serverTime).getTime();
  const days = (milliseconds: number) => Math.max(0, Math.ceil(milliseconds / 86400000));
  const professionals = data.professionalAccounts;
  const accountsById = new Map(professionals.map((account) => [account.id, account]));
  const paymentsByUser = new Map<number, typeof data.subscriptionPayments>();
  for (const payment of data.subscriptionPayments) {
    const accountPayments = paymentsByUser.get(payment.userId) || [];
    accountPayments.push(payment);
    paymentsByUser.set(payment.userId, accountPayments);
  }
  const trialsByUser = new Map(data.professionalTrials.map((trial) => [trial.userId, trial]));
  const accountRows = professionals.map((account) => {
    const trial = trialsByUser.get(account.id);
    const payments = paymentsByUser.get(account.id) || [];
    const latestPayment = [...payments].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    const activePayments = payments
      .filter((item) => item.status === "validé" && item.validUntil)
      .sort((a, b) => new Date(b.validUntil!).getTime() - new Date(a.validUntil!).getTime());
    const latestActivePayment = activePayments[0];
    const paymentUntil = latestActivePayment?.validUntil ? new Date(latestActivePayment.validUntil) : null;
    const trialUntil = trial ? new Date(trial.validUntil) : null;
    const activePeriod = [trialUntil, paymentUntil]
      .filter((value): value is Date => value !== null && value.getTime() > now)
      .sort((a, b) => b.getTime() - a.getTime())[0] || null;
    const isTrial = Boolean(activePeriod && trialUntil?.getTime() === activePeriod.getTime() && (!paymentUntil || trialUntil > paymentUntil));
    const periodStart = activePeriod
      ? isTrial && trial ? new Date(trial.startedAt) : new Date(activePeriod.getTime() - 30 * 86400000)
      : null;
    const pendingPayment = payments.find((item) => item.status === "en attente");
    const hasExpiredPeriod = Boolean(!activePeriod && (trialUntil || activePayments.length));
    const status = activePeriod ? isTrial ? "Essai gratuit" : "Abonnement actif"
      : pendingPayment ? "Paiement à vérifier"
        : hasExpiredPeriod ? "Accès expiré" : "Sans abonnement";
    const elapsedDays = periodStart ? Math.min(30, Math.floor(Math.max(0, now - periodStart.getTime()) / 86400000)) : null;
    const remainingDays = activePeriod ? days(activePeriod.getTime() - now) : null;
    const expiredDays = !activePeriod && hasExpiredPeriod
      ? days(now - Math.max(trialUntil?.getTime() || 0, latestActivePayment?.validUntil ? new Date(latestActivePayment.validUntil).getTime() : 0))
      : null;
    const haystack = `${account.fullName} ${account.email} ${account.role} ${latestPayment?.transactionReference || ""}`.toLocaleLowerCase("fr");
    return { account, trial, latestPayment, latestActivePayment, activePeriod, isTrial, periodStart, elapsedDays, remainingDays, expiredDays, pendingPayment, status, haystack };
  });
  const filteredAccounts = accountRows.filter((item) => !accountSearch || item.haystack.includes(accountSearch.toLocaleLowerCase("fr")));
  const pageSize = 50;
  const accountPageIndex = Math.min(accountPage, Math.max(0, Math.ceil(filteredAccounts.length / pageSize) - 1));
  const visibleAccounts = filteredAccounts.slice(accountPageIndex * pageSize, (accountPageIndex + 1) * pageSize);
  const filteredPayments = [...data.subscriptionPayments]
    .filter((item) => paymentFilter === "tous" || item.status === paymentFilter)
    .filter((item) => {
      if (!paymentSearch) return true;
      const account = accountsById.get(item.userId);
      return `${account?.fullName || ""} ${account?.email || ""} ${item.transactionReference} ${item.senderPhone}`
        .toLocaleLowerCase("fr").includes(paymentSearch.toLocaleLowerCase("fr"));
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const paymentPageIndex = Math.min(paymentPage, Math.max(0, Math.ceil(filteredPayments.length / pageSize) - 1));
  const visiblePayments = filteredPayments.slice(paymentPageIndex * pageSize, (paymentPageIndex + 1) * pageSize);
  const validatedPayments = data.subscriptionPayments.filter((item) => item.status === "validé");
  const activeTrials = accountRows.filter((item) => item.status === "Essai gratuit").length;
  const activeSubscriptions = accountRows.filter((item) => item.status === "Abonnement actif").length;
  const expiredAccounts = accountRows.filter((item) => item.status === "Accès expiré").length;
  const review = async (id: number, decision: "validé" | "refusé") => {
    if (decision === "refusé" && !window.confirm("Refuser cette demande de paiement ?")) return;
    setBusy(id);
    try {
      await act("reviewSubscriptionPayment", { id, decision });
    } catch {
      // act affiche déjà l’erreur à l’administration.
    } finally {
      setBusy(null);
    }
  };
  return <div>
    <PageHeading eyebrow="ABONNEMENTS PROFESSIONNELS" title="Abonnements & paiements" subtitle="Suivez les essais, les échéances et le registre des paiements des médecins et établissements." />
    <div className="metrics-grid">
      <MetricCard icon={Users} label="Comptes professionnels" value={professionals.length} sub="Médecins et établissements" tone="blue" />
      <MetricCard icon={Activity} label="Essais en cours" value={activeTrials} sub="Accès gratuit de 30 jours" tone="purple" />
      <MetricCard icon={CheckCircle2} label="Abonnements actifs" value={activeSubscriptions} sub="Période payante en cours" tone="mint" />
      <MetricCard icon={AlertCircle} label="Accès expirés" value={expiredAccounts} sub="Comptes bloqués sans renouvellement" tone="orange" />
      <MetricCard icon={FileText} label="Paiements à vérifier" value={pending.length} sub="Références en attente" tone="orange" />
      <MetricCard icon={Wallet} label="Montant validé" value={money(validatedPayments.reduce((sum, item) => sum + item.amount, 0))} sub={`${validatedPayments.length} paiement(s) confirmé(s)`} tone="mint" />
    </div>
    <section className="card card-pad">
      <div className="section-heading">
        <div><h2>Registre des abonnements</h2><p>Durée écoulée et restante calculées à la date du chargement.</p></div>
        <SearchField value={accountSearch} onChange={(value) => { setAccountSearch(value); setAccountPage(0); }} placeholder="Rechercher un professionnel..." />
      </div>
      <div className="table-wrap"><table className="data-table">
        <thead><tr><th scope="col">PROFESSIONNEL</th><th scope="col">OFFRE / STATUT</th><th scope="col">TEMPS ÉCOULÉ</th><th scope="col">TEMPS RESTANT</th><th scope="col">PÉRIODE</th><th scope="col">DERNIER PAIEMENT</th></tr></thead>
        <tbody>{visibleAccounts.map((item) => {
          const paid = item.latestActivePayment;
          const progress = item.elapsedDays === null ? 0 : Math.min(100, Math.round(item.elapsedDays / 30 * 100));
          return <tr key={item.account.id}>
            <td><strong>{item.account.fullName}</strong><br /><small>{item.account.email} · {item.account.role === "doctor" ? "Médecin" : "Établissement"} · {item.account.isActive ? "Compte actif" : "Compte désactivé"}</small></td>
            <td><StatusBadge status={item.status} /><br /><small>{item.pendingPayment ? `En attente : ${item.pendingPayment.plan} · ${money(item.pendingPayment.amount)}` : paid ? `${paid.plan === "essentiel" ? "Essentiel" : "Professionnel"} · ${money(paid.amount)}` : item.trial ? "Essai gratuit" : "Aucune période enregistrée"}</small></td>
            <td>{item.elapsedDays !== null ? <><strong>{item.elapsedDays} / 30 jours</strong><div className="progress-track"><i style={{ width: `${progress}%` }} /></div></> : item.expiredDays !== null ? `Expiré depuis ${item.expiredDays} jour${item.expiredDays > 1 ? "s" : ""}` : "—"}</td>
            <td>{item.remainingDays !== null ? <strong>{item.remainingDays} jour{item.remainingDays > 1 ? "s" : ""}</strong> : item.status === "Paiement à vérifier" ? "Après vérification" : "—"}</td>
            <td>{item.periodStart ? <>{shortDate(item.periodStart)}<br /><small>au {shortDate(item.activePeriod!)}</small></> : item.trial ? <>{shortDate(item.trial.startedAt)}<br /><small>au {shortDate(item.trial.validUntil)}</small></> : "—"}</td>
            <td>{item.latestPayment ? <><strong>{money(item.latestPayment.amount)}</strong><br /><small>{shortDate(item.latestPayment.createdAt)} · {item.latestPayment.transactionReference}</small></> : "Aucun"}</td>
          </tr>;
        })}</tbody>
      </table></div>
      {!filteredAccounts.length && <EmptyState icon={Users} title="Aucun professionnel trouvé" description="Aucun compte ne correspond à cette recherche." />}
      {filteredAccounts.length > pageSize && <div className="table-pagination"><span>{accountPageIndex * pageSize + 1}–{Math.min((accountPageIndex + 1) * pageSize, filteredAccounts.length)} / {filteredAccounts.length}</span><button className="btn btn-soft btn-sm" disabled={accountPageIndex === 0} onClick={() => setAccountPage(accountPageIndex - 1)}>Précédent</button><button className="btn btn-soft btn-sm" disabled={(accountPageIndex + 1) * pageSize >= filteredAccounts.length} onClick={() => setAccountPage(accountPageIndex + 1)}>Suivant</button></div>}
    </section>
    <section className="card card-pad">
      <SectionHeading title="Registre détaillé des paiements" subtitle="Conservez les références et vérifiez chaque transfert avant validation." />
      <div className="section-heading">
        <div className="tabs">{[["tous", "Tous"], ["en attente", "À vérifier"], ["validé", "Validés"], ["refusé", "Refusés"]].map(([value, label]) => <button key={value} className={paymentFilter === value ? "active" : ""} onClick={() => { setPaymentFilter(value); setPaymentPage(0); }}>{label} ({value === "tous" ? data.subscriptionPayments.length : data.subscriptionPayments.filter((item) => item.status === value).length})</button>)}</div>
        <SearchField value={paymentSearch} onChange={(value) => { setPaymentSearch(value); setPaymentPage(0); }} placeholder="Nom, référence, téléphone..." />
      </div>
      <div className="table-wrap"><table className="data-table">
        <thead><tr><th scope="col">COMPTE</th><th scope="col">OFFRE</th><th scope="col">OPÉRATEUR</th><th scope="col">EXPÉDITEUR</th><th scope="col">RÉFÉRENCE</th><th scope="col">MONTANT</th><th scope="col">SOUMIS / TRAITÉ</th><th scope="col">STATUT / ÉCHÉANCE</th><th scope="col">ACTION</th></tr></thead>
        <tbody>{visiblePayments.map((item) => {
          const account = accountsById.get(item.userId);
          const reviewer = item.reviewedBy ? data.users.find((user) => user.id === item.reviewedBy) : null;
          return <tr key={item.id}>
            <td><strong>{account?.fullName || `Compte #${item.userId}`}</strong><br /><small>{account?.email || (item.accountRole === "doctor" ? "Médecin" : "Établissement")}</small></td>
            <td>{item.plan === "essentiel" ? "Essentiel" : "Professionnel"}<br /><small>{item.accountRole === "doctor" ? "Médecin" : "Établissement"}</small></td>
            <td>{item.provider === "mtn" ? "MTN MoMo" : item.provider === "moov" ? "Moov Money" : "Celtiis"}</td>
            <td>{item.senderPhone}</td>
            <td><strong>{item.transactionReference}</strong></td>
            <td>{money(item.amount)}</td>
            <td>{shortDate(item.createdAt)}{item.reviewedAt && <small><br />Traité le {shortDate(item.reviewedAt)}{reviewer ? ` par ${reviewer.fullName}` : ""}</small>}</td>
            <td><StatusBadge status={item.status} />{item.validUntil && <small><br />actif jusqu’au {shortDate(item.validUntil)}</small>}</td>
            <td>{item.status === "en attente" ? <div className="row-actions">
              <button className="btn btn-primary btn-sm" disabled={busy === item.id} onClick={() => review(item.id, "validé")}>Valider</button>
              <button className="btn btn-soft btn-sm" disabled={busy === item.id} onClick={() => review(item.id, "refusé")}>Refuser</button>
            </div> : "—"}</td>
          </tr>;
        })}</tbody>
      </table></div>
      {!filteredPayments.length && <EmptyState icon={Wallet} title="Aucun paiement trouvé" description="Les paiements correspondant à ces filtres apparaîtront ici." />}
      {filteredPayments.length > pageSize && <div className="table-pagination"><span>{paymentPageIndex * pageSize + 1}–{Math.min((paymentPageIndex + 1) * pageSize, filteredPayments.length)} / {filteredPayments.length}</span><button className="btn btn-soft btn-sm" disabled={paymentPageIndex === 0} onClick={() => setPaymentPage(paymentPageIndex - 1)}>Précédent</button><button className="btn btn-soft btn-sm" disabled={(paymentPageIndex + 1) * pageSize >= filteredPayments.length} onClick={() => setPaymentPage(paymentPageIndex + 1)}>Suivant</button></div>}
    </section>
  </div>;
}

function AdminStatistics({ data }: ScreenProps) {
  const months = Array.from({ length: 6 }, (_, index) => { const date = new Date(); date.setMonth(date.getMonth() - (5 - index)); return date; });
  const visits = months.map((month) => data.appointments.filter((item) => { const date = new Date(item.scheduledAt); return date.getMonth() === month.getMonth() && date.getFullYear() === month.getFullYear(); }).length);
  const revenue = months.map((month) => data.payments.filter((item) => { const date = new Date(item.createdAt); return item.status === "payé" && date.getMonth() === month.getMonth() && date.getFullYear() === month.getFullYear(); }).reduce((sum, item) => sum + item.amount, 0));
  const cities = [...new Set(data.hospitals.map((item) => item.city))];
  return <div><PageHeading eyebrow="DONNÉES NATIONALES" title="Statistiques du réseau" subtitle="Mesurez l’impact de BTCsanté+ sur l’accès aux soins au Bénin." action={<a className="btn btn-primary" href="/api/export?type=report"><Download size={17} />Rapport PDF</a>} /><div className="metrics-grid"><MetricCard icon={Users} label="Patients connectés" value={data.users.filter((user) => user.role === "patient").length} sub="Identités santé" tone="blue" /><MetricCard icon={Hospital} label="Établissements" value={data.hospitals.length} sub="Partout au Bénin" tone="mint" /><MetricCard icon={Stethoscope} label="Médecins" value={data.doctors.length} sub="Professionnels du réseau" tone="purple" /><MetricCard icon={Droplets} label="Dons de sang" value={data.donations.length} sub="Gestes solidaires" tone="rose" /></div><div className="dashboard-columns"><section className="card card-pad"><SectionHeading title="Consultations par mois" subtitle="Évolution des rendez-vous" /><MiniBars values={visits} labels={months.map((date) => new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(date).replace(".", ""))} color="#16865e" /></section><section className="card card-pad"><SectionHeading title="Paiements par mois" subtitle="Volume réglé en milliers de FCFA" /><MiniBars values={revenue.map((amount) => Math.round(amount / 1000))} labels={months.map((date) => new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(date).replace(".", ""))} color="#e4ad38" /></section></div><div className="dashboard-columns"><section className="card card-pad"><SectionHeading title="Couverture géographique" subtitle="Établissements par ville" />{cities.length ? cities.map((city) => <div className="report-service" key={city}><div><strong>{city}</strong><span>{data.hospitals.filter((item) => item.city === city).length} établissement(s)</span></div><div className="progress-track"><i style={{ width: `${data.hospitals.filter((item) => item.city === city).length / Math.max(1, data.hospitals.length) * 100}%` }} /></div></div>) : <p className="report-empty">Aucun établissement rattaché au réseau : la couverture par ville apparaîtra dès les premières adhésions.</p>}</section><section className="card card-pad"><SectionHeading title="Capacité du réseau" subtitle="Lits disponibles et occupés" />{data.hospitals.length ? data.hospitals.map((hospital) => <div className="report-service" key={hospital.id}><div><strong>{hospital.shortName}</strong><span>{hospital.bedsOccupied}/{hospital.bedsTotal} lits</span></div><div className="progress-track"><i style={{ width: `${hospital.bedsTotal ? hospital.bedsOccupied / hospital.bedsTotal * 100 : 0}%` }} /></div></div>) : <p className="report-empty">Aucun lit déclaré pour le moment.</p>}</section></div>
    <section className="card card-pad"><SectionHeading title="Exports de données" subtitle="Fichiers CSV compatibles Excel, sans donnée clinique" /><div className="export-grid">
      {[["utilisateurs", "Utilisateurs", "Comptes, rôles, NPI et rattachements"], ["etablissements", "Établissements", "Fiches, capacité et activité"], ["paiements", "Paiements", "Transactions et références de règlement"], ["consentements", "Consentements", "Accès accordés, expirés et révoqués"], ["demandes", "Demandes d’accès", "Candidatures et décisions"], ["audit", "Journal d’audit", "Traçabilité complète des actions"]].map(([kind, label, description]) => <a className="export-card" key={kind} href={`/api/export/csv?kind=${kind}`}><div className="list-icon blue"><Download size={18} /></div><div><strong>{label}</strong><span>{description}</span></div><ArrowRight size={15} /></a>)}
    </div><p className="form-help">Les observations médicales, ordonnances et résultats d’examen ne figurent dans aucun export : leur accès reste soumis au consentement du patient. Chaque téléchargement est journalisé.</p></section>
  </div>;
}

function AdminAudit({ data }: ScreenProps) {
  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const actionOptions = [...new Set(data.audit.map((item) => item.action))].sort((a, b) => a.localeCompare(b, "fr"));
  const filtered = data.audit.filter((log) => {
    if (actionFilter !== "all" && log.action !== actionFilter) return false;
    if (!query.trim()) return true;
    const actor = data.users.find((u) => u.id === log.userId);
    return `${log.action} ${log.resource} ${log.details || ""} ${actor?.fullName || ""}`.toLowerCase().includes(query.toLowerCase());
  });
  return <div>
    <PageHeading eyebrow="SÉCURITÉ NATIONALE" title="Journal d’audit" subtitle="Toutes les actions importantes réalisées sur la plateforme." action={<a className="btn btn-primary" href="/api/export/csv?kind=audit"><Download size={17} />Exporter en CSV</a>} />
    <div className="audit-intro"><ShieldCheck size={24} /><div><strong>Traçabilité nationale</strong><p>Connexions, accès aux dossiers, validations et modifications sont enregistrés. Le journal est conservé même lorsqu’un compte est supprimé.</p></div></div>
    <section className="card card-pad">
      <div className="section-heading">
        <div><h2>Activités du réseau</h2><p>{filtered.length} événement{filtered.length > 1 ? "s" : ""} affiché{filtered.length > 1 ? "s" : ""}</p></div>
        <div className="table-filters">
          <SearchField value={query} onChange={setQuery} placeholder="Rechercher un événement..." />
          <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} aria-label="Filtrer par action">
            <option value="all">Toutes les actions</option>
            {actionOptions.map((actName) => <option key={actName} value={actName}>{actName}</option>)}
          </select>
        </div>
      </div>
      {filtered.length ? <AuditTimeline logs={filtered} users={data.users} /> : <EmptyState icon={ShieldCheck} title="Aucune activité" description="Aucune action ne correspond à vos filtres." />}
    </section>
  </div>;
}

function AdminSettings({ data, act }: ScreenProps) {
  const get = (key: string) => data.settings.find((item) => item.key === key)?.value || "";
  const [email, setEmail] = useState(get("support_email"));
  const [saving, setSaving] = useState(false);
  const toggle = (key: string) => act("updateSetting", { key, value: get(key) === "true" ? "false" : "true" }).catch(() => { });
  const saveEmail = async (event: FormEvent) => { event.preventDefault(); setSaving(true); try { await act("updateSetting", { key: "support_email", value: email }); } catch { } finally { setSaving(false); } };
  const options = [["registrations_open", "Inscriptions patients", "Autoriser les nouveaux comptes patients", Users], ["appointment_reminders", "Rappels de rendez-vous", "Activer les rappels de consultation", CalendarDays], ["blood_donation_alerts", "Alertes de don de sang", "Informer les donneurs en cas de besoin", Droplets]] as const;
  return <div><PageHeading eyebrow="CONFIGURATION" title="Paramètres de la plateforme" subtitle="Gérez les options du réseau BTCsanté+ depuis un seul endroit." /><div className="settings-layout"><div className="card card-pad"><SectionHeading title="Fonctionnalités du réseau" subtitle="Ces réglages sont enregistrés pour toute la plateforme" />{options.map(([key, label, description, Icon]) => <div className="setting-option" key={key}><div className="list-icon mint"><Icon size={19} /></div><div><strong>{label}</strong><span>{description}</span></div><button className={`toggle-switch ${get(key) === "true" ? "on" : ""}`} onClick={() => toggle(key)} aria-label={`Activer ${label}`} aria-pressed={get(key) === "true"}><i /></button></div>)}</div><div className="settings-side"><div className="card card-pad"><SectionHeading title="Thème" subtitle="Choisissez l’apparence de votre espace" /><ThemeMenuSwitch /></div><div className="card card-pad"><SectionHeading title="Contact & support" /><form className="form-stack" onSubmit={saveEmail}><label className="field"><span>Adresse email de support</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><button className="btn btn-primary" disabled={saving}>{saving ? "Enregistrement..." : "Enregistrer"}</button></form></div><div className="card card-pad"><SectionHeading title="Sécurité" /><div className="setting-option"><div className="list-icon mint"><LockKeyhole size={20} /></div><div><strong>Double authentification</strong><span>Non proposée par la plateforme</span></div><StatusBadge status="inactif" /></div><p className="setting-note">Les comptes professionnels et administrateur reposent actuellement sur le mot de passe seul. Cette configuration est moins sûre qu’une authentification multifacteur et ne doit pas être considérée comme adaptée à la production de données de santé réelles.</p></div><a className="btn btn-outline btn-full" href="/api/export?type=report"><Download size={17} />Télécharger le rapport national</a></div></div></div>;
}
