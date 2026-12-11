"use client";

import { useState, type FormEvent } from "react";
import { Activity, AlertCircle, ArrowRight, BedDouble, Building2, CalendarCheck2, CalendarDays, CheckCircle2, ChevronRight, ClipboardList, Download, Droplets, FileBarChart2, FileText, HeartPulse, Hospital, Info, Package, PackageCheck, Pill, Plus, Printer, Search, ShieldCheck, ShoppingCart, Stethoscope, TrendingUp, Truck, UserRound, Users, Wallet } from "lucide-react";
import { AuditTimeline, Avatar, EmptyState, MetricCard, MiniBars, Modal, PageHeading, PatientDetailModal, SearchField, SectionHeading, StatusBadge, hour, longDate, money, shortDate, type ScreenProps } from "@/components/shared";
import { IdentitySearch } from "@/components/identity-search";
import { HospitalWorkspaceHome } from "@/components/care-workspace-home";
import { ThemeMenuSwitch } from "@/components/theme-toggle";
import type { HospitalService, PurchaseOrder, StockItem } from "@/lib/types";

export function HospitalPage({ page, ...props }: ScreenProps & { page: string }) {
  if (page === "identity") return <IdentitySearch role={props.data.user.role} act={props.act} toast={props.toast} />;
  if (page === "agenda") return <HospitalAgenda {...props} />;
  if (page === "doctors") return <HospitalDoctors {...props} />;
  if (page === "patients") return <HospitalPatients {...props} />;
  if (page === "services") return <HospitalServices {...props} />;
  if (page === "pharmacy") return <HospitalPharmacy {...props} />;
  if (page === "orders") return <HospitalOrders {...props} />;
  if (page === "finances") return <HospitalFinances {...props} />;
  if (page === "blood") return <HospitalBlood {...props} />;
  if (page === "reports") return <HospitalReports {...props} />;
  if (page === "audit") return <HospitalAudit {...props} />;
  if (page === "settings") return <HospitalSettings {...props} />;
  return <HospitalWorkspaceHome {...props} />;
}

function HospitalAgenda({ data, act, go }: ScreenProps) {
  const [tab, setTab] = useState<"avenir" | "aujourdhui" | "termine" | "annule" | "tous">("avenir");
  const [query, setQuery] = useState("");
  const [detailId, setDetailId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const serverNow = new Date(data.serverTime);
  const todayStr = serverNow.toDateString();
  const todayCount = data.appointments.filter((item) => item.status === "confirmé" && new Date(item.scheduledAt).toDateString() === todayStr).length;
  const upcomingCount = data.appointments.filter((item) => item.status === "confirmé" && new Date(item.scheduledAt).getTime() >= serverNow.getTime()).length;
  const appointments = [...data.appointments]
    .filter((item) => {
      if (tab === "aujourdhui") return new Date(item.scheduledAt).toDateString() === todayStr;
      if (tab === "avenir") return item.status === "confirmé" && new Date(item.scheduledAt).getTime() >= serverNow.getTime();
      if (tab === "termine") return item.status === "terminé";
      if (tab === "annule") return item.status === "annulé";
      return true;
    })
    .filter((item) => {
      if (!query.trim()) return true;
      const patient = data.users.find((u) => u.id === item.patientId);
      const doctor = data.doctors.find((d) => d.id === item.doctorId);
      return `${patient?.fullName || ""} ${patient?.npi || ""} ${doctor?.name || ""} ${item.reason || ""}`.toLowerCase().includes(query.toLowerCase());
    })
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

  const updateStatus = async (id: number, status: "terminé" | "annulé") => {
    if (status === "annulé" && !window.confirm("Annuler ce rendez-vous ? Le patient sera notifié.")) return;
    setBusyId(id);
    try { await act("updateAppointment", { id, status }); } catch {} finally { setBusyId(null); }
  };

  return <div>
    <PageHeading eyebrow="PLANNING ÉTABLISSEMENT" title="Rendez-vous de l’établissement" subtitle="Supervisez les consultations planifiées dans l’ensemble de vos services." />
    <div className="metrics-grid three">
      <MetricCard icon={CalendarDays} label="Aujourd’hui" value={todayCount} sub="Confirmés ce jour" tone="blue" />
      <MetricCard icon={CalendarCheck2} label="À venir" value={upcomingCount} sub="Consultations planifiées" tone="mint" />
      <MetricCard icon={CheckCircle2} label="Terminés" value={data.appointments.filter((item) => item.status === "terminé").length} sub="Consultations clôturées" tone="purple" />
    </div>
    <section className="card card-pad">
      <div className="section-heading">
        <div><h2>Agenda global</h2><p>{appointments.length} rendez-vous affiché{appointments.length > 1 ? "s" : ""}</p></div>
        <SearchField value={query} onChange={setQuery} placeholder="Patient, médecin ou motif..." />
      </div>
      <div className="tabs">
        {([["avenir", "À venir"], ["aujourdhui", "Aujourd'hui"], ["termine", "Terminés"], ["annule", "Annulés"], ["tous", "Tous"]] as const).map(([key, label]) => (
          <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      {appointments.length ? appointments.map((appointment) => {
        const patient = data.users.find((u) => u.id === appointment.patientId);
        const doctor = data.doctors.find((d) => d.id === appointment.doctorId);
        return <div className="agenda-row" key={appointment.id}>
          <div className="agenda-hour"><strong>{hour(appointment.scheduledAt)}</strong><span>{shortDate(appointment.scheduledAt)}</span></div>
          <Avatar name={patient?.fullName || "Patient"} size={43} />
          <div className="agenda-person">
            <strong>{patient?.fullName || "Consentement patient requis"}</strong>
            <span>{doctor?.name || "Médecin"} · {appointment.reason || "Consultation"}{patient?.npi ? ` · ${patient.npi}` : ""}</span>
          </div>
          <StatusBadge status={appointment.status} />
          <div className="agenda-actions">
            {patient ? (
              <button className="btn btn-outline btn-sm" onClick={() => setDetailId(appointment.patientId)}>Dossier</button>
            ) : (
              <button className="btn btn-outline btn-sm" onClick={() => go("identity")}>Vérifier NPI</button>
            )}
            {appointment.status === "confirmé" && (
              <>
                <button className="btn btn-soft btn-sm" disabled={busyId === appointment.id} onClick={() => updateStatus(appointment.id, "terminé")}>Clôturer</button>
                <button className="btn btn-outline btn-sm" disabled={busyId === appointment.id} onClick={() => updateStatus(appointment.id, "annulé")}>Annuler</button>
              </>
            )}
          </div>
        </div>;
      }) : <EmptyState icon={CalendarDays} title="Aucun rendez-vous" description="Les rendez-vous pris dans votre établissement apparaîtront ici." />}
    </section>
    <PatientDetailModal patientId={detailId} onClose={() => setDetailId(null)} role="hospital" />
  </div>;
}

function HospitalDoctors({ data, act }: ScreenProps) {
  const [invite, setInvite] = useState(false);
  const [form, setForm] = useState({ applicantName: "", email: "", phone: "", specialty: "", licenseNumber: "" });
  const [saving, setSaving] = useState(false);
  const submit = async (event: FormEvent) => { event.preventDefault(); setSaving(true); try { await act("requestDoctor", form); setInvite(false); setForm({ applicantName: "", email: "", phone: "", specialty: "", licenseNumber: "" }); } catch {} finally { setSaving(false); } };
  return <div><PageHeading eyebrow="ÉQUIPE MÉDICALE" title="Gestion des médecins" subtitle="Retrouvez les professionnels de santé et leur activité dans votre établissement." action={<button className="btn btn-primary" onClick={() => setInvite(true)}><Plus size={18} />Ajouter un médecin</button>} /><div className="metrics-grid three"><MetricCard icon={Stethoscope} label="Médecins actifs" value={data.doctors.filter((item) => item.status === "actif").length} sub="Dans votre établissement" tone="mint" /><MetricCard icon={CalendarDays} label="Rendez-vous gérés" value={data.appointments.length} sub="Toutes spécialités" tone="blue" /><MetricCard icon={Activity} label="Spécialités" value={new Set(data.doctors.map((item) => item.specialty)).size} sub="À disposition des patients" tone="purple" /></div><section className="card card-pad"><SectionHeading title="Équipe médicale" subtitle="Professionnels rattachés à l’établissement" /><div className="table-wrap"><table className="data-table"><thead><tr><th scope="col">MÉDECIN</th><th scope="col">SPÉCIALITÉ</th><th scope="col">NUMÉRO D’ORDRE</th><th scope="col">CONSULTATIONS</th><th scope="col">STATUT</th></tr></thead><tbody>{data.doctors.map((doctor) => <tr key={doctor.id}><td><div className="table-primary"><Avatar name={doctor.name} size={38} /><div><strong>{doctor.name}</strong><small>{doctor.email}</small></div></div></td><td>{doctor.specialty}</td><td><span className="mono-text">{doctor.licenseNumber}</span></td><td><strong>{data.appointments.filter((item) => item.doctorId === doctor.id).length}</strong> rendez-vous</td><td><StatusBadge status={doctor.status} /></td></tr>)}</tbody></table></div></section><div className="record-security-note"><ShieldCheck size={19} />Les nouveaux médecins doivent être validés par l’administration BTCsanté+ avant leur accès.</div><Modal open={invite} onClose={() => setInvite(false)} title="Demander l’ajout d’un médecin" subtitle="La demande sera examinée par l’administration."><form className="form-stack" onSubmit={submit}><label className="field"><span>Nom du médecin</span><input value={form.applicantName} onChange={(event) => setForm({ ...form, applicantName: event.target.value })} placeholder="Dr. Nom Prénom" required /></label><div className="form-grid"><label className="field"><span>Email professionnel</span><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label><label className="field"><span>Téléphone</span><input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label></div><div className="form-grid"><label className="field"><span>Spécialité</span><input value={form.specialty} onChange={(event) => setForm({ ...form, specialty: event.target.value })} placeholder="Cardiologie, pédiatrie..." required /></label><label className="field"><span>Numéro d’ordre</span><input value={form.licenseNumber} onChange={(event) => setForm({ ...form, licenseNumber: event.target.value })} placeholder="Ex. ONMB-2026-..." /></label></div><div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setInvite(false)}>Annuler</button><button className="btn btn-primary" disabled={saving}>{saving ? "Envoi..." : "Soumettre la demande"}</button></div></form></Modal></div>;
}

function HospitalPatients({ data, search }: ScreenProps) {
  const [query, setQuery] = useState(search);
  const [detailId, setDetailId] = useState<number | null>(null);
  const patients = data.users.filter((user) => user.role === "patient" && `${user.fullName} ${user.npi} ${user.phone}`.toLowerCase().includes(query.toLowerCase()));
  return <div><PageHeading eyebrow="PATIENTS & DOSSIERS" title="Patients de l’établissement" subtitle="Accédez aux dossiers des patients suivis par votre équipe." /><section className="card card-pad"><div className="section-heading"><div><h2>Répertoire patients</h2><p>{patients.length} patient{patients.length > 1 ? "s" : ""} suivi{patients.length > 1 ? "s" : ""}</p></div><SearchField value={query} onChange={setQuery} placeholder="Rechercher par nom ou NPI..." /></div><div className="table-wrap"><table className="data-table"><thead><tr><th scope="col">PATIENT</th><th scope="col">NPI</th><th scope="col">GROUPE</th><th scope="col">RENDEZ-VOUS</th><th scope="col">VILLE</th><th scope="col"></th></tr></thead><tbody>{patients.map((patient) => <tr key={patient.id}><td><div className="table-primary"><Avatar name={patient.fullName} size={38} /><div><strong>{patient.fullName}</strong><small>{patient.email}</small></div></div></td><td><span className="mono-text">{patient.npi}</span></td><td><span className="blood-pill">{patient.bloodGroup || "—"}</span></td><td>{data.appointments.filter((item) => item.patientId === patient.id).length}</td><td>{patient.city}</td><td><button className="btn btn-soft btn-sm" onClick={() => setDetailId(patient.id)}>Voir le dossier <ArrowRight size={14} /></button></td></tr>)}</tbody></table>{!patients.length && <EmptyState icon={Users} title="Aucun patient trouvé" />}</div></section><PatientDetailModal patientId={detailId} onClose={() => setDetailId(null)} role="hospital" /></div>;
}

function HospitalServices({ data, act }: ScreenProps) {
  const [adding, setAdding] = useState(false);
  const [edit, setEdit] = useState<HospitalService | null>(null);
  const [occupied, setOccupied] = useState(0);
  const [form, setForm] = useState({ name: "", bedsTotal: "", equipment: "" });
  const [saving, setSaving] = useState(false);
  const [busyServiceId, setBusyServiceId] = useState<number | null>(null);
  const submitAdd = async (event: FormEvent) => { event.preventDefault(); setSaving(true); try { await act("addService", { ...form, bedsTotal: Number(form.bedsTotal) }); setAdding(false); setForm({ name: "", bedsTotal: "", equipment: "" }); } catch {} finally { setSaving(false); } };
  const submitEdit = async (event: FormEvent) => { event.preventDefault(); if (!edit) return; setSaving(true); try { await act("updateService", { id: edit.id, bedsOccupied: occupied }); setEdit(null); } catch {} finally { setSaving(false); } };
  const quickDelta = async (service: HospitalService, delta: number) => {
    const next = Math.max(0, Math.min(service.bedsTotal, service.bedsOccupied + delta));
    if (next === service.bedsOccupied) return;
    setBusyServiceId(service.id);
    try { await act("updateService", { id: service.id, bedsOccupied: next }); } catch {} finally { setBusyServiceId(null); }
  };
  const total = data.services.reduce((sum, item) => sum + item.bedsTotal, 0);
  const used = data.services.reduce((sum, item) => sum + item.bedsOccupied, 0);
  return <div><PageHeading eyebrow="INFRASTRUCTURES" title="Services & lits" subtitle="Suivez l’occupation de vos services et ajustez les lits en un clic." action={<button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={17} />Ajouter un service</button>} /><div className="metrics-grid three"><MetricCard icon={Hospital} label="Services" value={data.services.length} sub="Services actifs" tone="blue" /><MetricCard icon={BedDouble} label="Lits disponibles" value={total - used} sub={`Sur ${total} lits au total`} tone="mint" /><MetricCard icon={Activity} label="Taux d’occupation" value={`${total ? Math.round(used / total * 100) : 0}%`} sub={`${used} lits occupés`} tone="orange" /></div><div className="service-grid">{data.services.map((service) => { const percent = service.bedsTotal ? Math.round(service.bedsOccupied / service.bedsTotal * 100) : 0; return <div className="card service-card" key={service.id} data-rise><div className="service-card-top"><div className="list-icon blue"><BedDouble size={21} /></div><span className={percent >= 85 ? "service-load high" : "service-load"}>{percent >= 85 ? "Charge élevée" : "Disponible"}</span></div><h3>{service.name}</h3><p>{service.equipment || "Équipements à renseigner"}</p><div className="service-numbers"><strong>{service.bedsOccupied}<small> / {service.bedsTotal}</small></strong><span>lits occupés</span></div><div className="progress-track"><i style={{ width: `${percent}%`, background: percent >= 85 ? "#ed9c5a" : "var(--brand)" }} /></div><div className="service-card-actions"><div className="service-step-group"><button type="button" className="btn btn-outline btn-sm" disabled={busyServiceId === service.id || service.bedsOccupied <= 0} onClick={() => quickDelta(service, -1)} aria-label={`Libérer un lit en ${service.name}`}>−1 lit</button><button type="button" className="btn btn-soft btn-sm" disabled={busyServiceId === service.id || service.bedsOccupied >= service.bedsTotal} onClick={() => quickDelta(service, 1)} aria-label={`Occuper un lit en ${service.name}`}>+1 lit</button></div><button className="text-link" onClick={() => { setEdit(service); setOccupied(service.bedsOccupied); }}>Modifier <ArrowRight size={15} /></button></div></div>; })}</div><Modal open={adding} onClose={() => setAdding(false)} title="Ajouter un service" subtitle="Créez une nouvelle unité dans votre établissement."><form className="form-stack" onSubmit={submitAdd}><label className="field"><span>Nom du service</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Ex. Dermatologie" required /></label><label className="field"><span>Capacité en lits</span><input type="number" min="0" value={form.bedsTotal} onChange={(event) => setForm({ ...form, bedsTotal: event.target.value })} required /></label><label className="field"><span>Équipements principaux</span><input value={form.equipment} onChange={(event) => setForm({ ...form, equipment: event.target.value })} placeholder="Ex. Échographe, scanner..." /></label><div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setAdding(false)}>Annuler</button><button className="btn btn-primary" disabled={saving}>Ajouter le service</button></div></form></Modal><Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={`Occupation · ${edit?.name || "Service"}`} subtitle="Actualisez le nombre de lits occupés."><form className="form-stack" onSubmit={submitEdit}><label className="field"><span>Lits occupés (sur {edit?.bedsTotal || 0})</span><input type="number" min="0" max={edit?.bedsTotal || 0} value={occupied} onChange={(event) => setOccupied(Number(event.target.value))} required /></label><div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setEdit(null)}>Annuler</button><button className="btn btn-primary" disabled={saving}>Enregistrer</button></div></form></Modal></div>;
}

function HospitalPharmacy({ data, act }: ScreenProps) {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"tous" | "faible" | "peremption">("tous");
  const [adding, setAdding] = useState(false);
  const [edit, setEdit] = useState<StockItem | null>(null);
  const [quantity, setQuantity] = useState(0);
  const [form, setForm] = useState({ name: "", category: "Médicaments", quantity: "", minQuantity: "10", unit: "unités", price: "", expiryDate: "" });
  const [saving, setSaving] = useState(false);
  const now = new Date(data.serverTime).getTime();
  const low = data.stocks.filter((item) => item.quantity <= item.minQuantity);
  const expiring = data.stocks.filter((item) => item.expiryDate && new Date(item.expiryDate).getTime() < now + 30 * 86400000);
  const items = data.stocks.filter((item) => {
    if (tab === "faible" && item.quantity > item.minQuantity) return false;
    if (tab === "peremption" && !(item.expiryDate && new Date(item.expiryDate).getTime() < now + 30 * 86400000)) return false;
    return `${item.name} ${item.category}`.toLowerCase().includes(query.toLowerCase());
  });
  const submitAdd = async (event: FormEvent) => { event.preventDefault(); setSaving(true); try { await act("addStock", { ...form, quantity: Number(form.quantity), minQuantity: Number(form.minQuantity), price: Number(form.price) }); setAdding(false); setForm({ name: "", category: "Médicaments", quantity: "", minQuantity: "10", unit: "unités", price: "", expiryDate: "" }); } catch {} finally { setSaving(false); } };
  const submitEdit = async (event: FormEvent) => { event.preventDefault(); if (!edit) return; setSaving(true); try { await act("adjustStock", { id: edit.id, quantity }); setEdit(null); } catch {} finally { setSaving(false); } };
  return <div><PageHeading eyebrow="PHARMACIE" title="Stock & pharmacie" subtitle="Gardez le contrôle sur vos médicaments, consommables et équipements." action={<button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={17} />Ajouter un article</button>} /><div className="metrics-grid three"><MetricCard icon={Package} label="Articles en stock" value={data.stocks.length} sub="Références inventoriées" tone="blue" /><MetricCard icon={AlertCircle} label="Stock faible" value={low.length} sub="Articles à réapprovisionner" tone="orange" /><MetricCard icon={CalendarDays} label="Péremption proche" value={expiring.length} sub="Dans les 30 prochains jours" tone="rose" /></div>{(low.length > 0 || expiring.length > 0) && <div className="stock-warning"><AlertCircle size={20} /><span><strong>Attention au stock :</strong> {low.length} article{low.length > 1 ? "s" : ""} sous le seuil et {expiring.length} proche{expiring.length > 1 ? "s" : ""} de la péremption.</span></div>}<section className="card card-pad"><div className="section-heading"><div><h2>Inventaire</h2><p>Médicaments et consommables disponibles</p></div><SearchField value={query} onChange={setQuery} placeholder="Rechercher un article..." /></div><div className="tabs">{([["tous", `Tous (${data.stocks.length})`], ["faible", `Stock faible (${low.length})`], ["peremption", `Péremption proche (${expiring.length})`]] as const).map(([key, label]) => <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>)}</div><div className="table-wrap"><table className="data-table"><thead><tr><th scope="col">ARTICLE</th><th scope="col">CATÉGORIE</th><th scope="col">QUANTITÉ</th><th scope="col">SEUIL MIN.</th><th scope="col">PÉREMPTION</th><th scope="col">STATUT</th><th scope="col"></th></tr></thead><tbody>{items.map((item) => { const isLow = item.quantity <= item.minQuantity; const isExpiring = item.expiryDate && new Date(item.expiryDate).getTime() < now + 30 * 86400000; return <tr key={item.id}><td><div className="table-primary"><span className="table-icon"><Pill size={17} /></span><strong>{item.name}</strong></div></td><td>{item.category}</td><td><strong>{item.quantity}</strong> <span className="muted-small">{item.unit}</span></td><td>{item.minQuantity}</td><td>{item.expiryDate ? shortDate(item.expiryDate) : "—"}</td><td><StatusBadge status={isLow ? "Stock faible" : isExpiring ? "À surveiller" : "actif"} /></td><td><button className="btn btn-outline btn-sm" onClick={() => { setEdit(item); setQuantity(item.quantity); }}>Ajuster</button></td></tr>; })}</tbody></table>{!items.length && <EmptyState icon={Package} title="Aucun article trouvé" />}</div></section><Modal open={adding} onClose={() => setAdding(false)} title="Ajouter un article" subtitle="Enregistrez un nouvel article à l’inventaire."><form className="form-stack" onSubmit={submitAdd}><div className="form-grid"><label className="field"><span>Nom de l’article</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label><label className="field"><span>Catégorie</span><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}><option>Médicaments</option><option>Consommables</option><option>Équipements</option></select></label></div><div className="form-grid three"><label className="field"><span>Quantité</span><input type="number" min="0" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} required /></label><label className="field"><span>Seuil minimum</span><input type="number" min="0" value={form.minQuantity} onChange={(event) => setForm({ ...form, minQuantity: event.target.value })} required /></label><label className="field"><span>Unité</span><input value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} /></label></div><div className="form-grid"><label className="field"><span>Prix unitaire (FCFA)</span><input type="number" min="0" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></label><label className="field"><span>Date de péremption</span><input type="date" value={form.expiryDate} onChange={(event) => setForm({ ...form, expiryDate: event.target.value })} /></label></div><div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setAdding(false)}>Annuler</button><button className="btn btn-primary" disabled={saving}>Ajouter au stock</button></div></form></Modal><Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={`Ajuster · ${edit?.name || "Article"}`} subtitle="Mettez à jour la quantité disponible."><form className="form-stack" onSubmit={submitEdit}><label className="field"><span>Nouvelle quantité ({edit?.unit})</span><input type="number" min="0" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} required /></label><div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setEdit(null)}>Annuler</button><button className="btn btn-primary" disabled={saving}>Enregistrer</button></div></form></Modal></div>;
}

function HospitalOrders({ data, act }: ScreenProps) {
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState<"toutes" | "encours" | "recues" | "annulees">("toutes");
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({ supplier: "", itemName: "", quantity: "", totalCost: "" });
  const [saving, setSaving] = useState(false);
  const [receiving, setReceiving] = useState<PurchaseOrder | null>(null);
  const [restockItemId, setRestockItemId] = useState("");

  const inProgress = data.orders.filter((item) => item.status === "commandé" || item.status === "en livraison");
  const received = data.orders.filter((item) => item.status === "reçu");
  const cancelled = data.orders.filter((item) => item.status === "annulé");
  const filtered = [...data.orders]
    .reverse()
    .filter((item) => {
      if (tab === "encours") return item.status === "commandé" || item.status === "en livraison";
      if (tab === "recues") return item.status === "reçu";
      if (tab === "annulees") return item.status === "annulé";
      return true;
    })
    .filter((item) => `${item.itemName} ${item.supplier}`.toLowerCase().includes(query.toLowerCase()));

  const submit = async (event: FormEvent) => { event.preventDefault(); setSaving(true); try { await act("createOrder", { ...form, quantity: Number(form.quantity), totalCost: Number(form.totalCost) }); setAdding(false); setForm({ supplier: "", itemName: "", quantity: "", totalCost: "" }); } catch {} finally { setSaving(false); } };
  const openReceive = (order: PurchaseOrder) => {
    const match = data.stocks.find((s) => s.name.toLowerCase().includes(order.itemName.toLowerCase()) || order.itemName.toLowerCase().includes(s.name.toLowerCase()));
    setReceiving(order);
    setRestockItemId(match ? String(match.id) : "");
  };
  const submitReceive = async (event: FormEvent) => {
    event.preventDefault();
    if (!receiving) return;
    setSaving(true);
    try {
      await act("updateOrder", {
        id: receiving.id,
        status: "reçu",
        restockItemId: restockItemId ? Number(restockItemId) : undefined,
      });
      setReceiving(null);
      setRestockItemId("");
    } catch {} finally { setSaving(false); }
  };

  return <div>
    <PageHeading eyebrow="APPROVISIONNEMENT" title="Commandes & fournisseurs" subtitle="Suivez vos achats, livraisons et réapprovisionnements automatiques." action={<button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={17} />Nouvelle commande</button>} />
    <div className="metrics-grid three">
      <MetricCard icon={ShoppingCart} label="Commandes" value={data.orders.length} sub="Dans votre historique" tone="blue" />
      <MetricCard icon={Truck} label="En cours" value={inProgress.length} sub="En commande ou livraison" tone="orange" />
      <MetricCard icon={PackageCheck} label="Réceptionnées" value={received.length} sub="Livraisons finalisées" tone="mint" />
    </div>
    <section className="card card-pad">
      <div className="section-heading">
        <div><h2>Suivi des commandes</h2><p>Tous vos fournisseurs et approvisionnements</p></div>
        <SearchField value={query} onChange={setQuery} placeholder="Article ou fournisseur..." />
      </div>
      <div className="tabs">
        {([["toutes", `Toutes (${data.orders.length})`], ["encours", `En cours (${inProgress.length})`], ["recues", `Reçues (${received.length})`], ["annulees", `Annulées (${cancelled.length})`]] as const).map(([key, label]) => (
          <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      <div className="table-wrap"><table className="data-table"><thead><tr><th scope="col">ARTICLE</th><th scope="col">FOURNISSEUR</th><th scope="col">QUANTITÉ</th><th scope="col">MONTANT</th><th scope="col">DATE</th><th scope="col">STATUT</th><th scope="col">ACTION</th></tr></thead><tbody>{filtered.map((order) => <tr key={order.id}><td><strong>{order.itemName}</strong></td><td>{order.supplier}</td><td>{order.quantity}</td><td>{money(order.totalCost)}</td><td>{shortDate(order.createdAt)}</td><td><select className="status-select" value={order.status} onChange={(event) => { const next = event.target.value; if (next === "reçu" && order.status !== "reçu") openReceive(order); else act("updateOrder", { id: order.id, status: next }).catch(() => {}); }}><option>commandé</option><option>en livraison</option><option>reçu</option><option>annulé</option></select></td><td>{order.status !== "reçu" && order.status !== "annulé" ? <button type="button" className="btn btn-soft btn-sm" onClick={() => openReceive(order)}>Réceptionner</button> : <StatusBadge status={order.status} />}</td></tr>)}</tbody></table>{!filtered.length && <EmptyState icon={ShoppingCart} title="Aucune commande trouvée" />}</div>
    </section>
    <Modal open={adding} onClose={() => setAdding(false)} title="Nouvelle commande" subtitle="Enregistrez une commande auprès d’un fournisseur."><form className="form-stack" onSubmit={submit}><label className="field"><span>Fournisseur</span><input value={form.supplier} onChange={(event) => setForm({ ...form, supplier: event.target.value })} placeholder="Nom du fournisseur" required /></label><label className="field"><span>Article commandé</span><input value={form.itemName} onChange={(event) => setForm({ ...form, itemName: event.target.value })} placeholder="Nom du produit" required /></label><div className="form-grid"><label className="field"><span>Quantité</span><input type="number" min="1" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} required /></label><label className="field"><span>Coût total (FCFA)</span><input type="number" min="0" value={form.totalCost} onChange={(event) => setForm({ ...form, totalCost: event.target.value })} required /></label></div><div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setAdding(false)}>Annuler</button><button className="btn btn-primary" disabled={saving}>Créer la commande</button></div></form></Modal>
    <Modal open={Boolean(receiving)} onClose={() => setReceiving(null)} title="Réceptionner la commande" subtitle={receiving ? `${receiving.quantity} × ${receiving.itemName} (${receiving.supplier})` : ""} size="small">
      <form className="form-stack" onSubmit={submitReceive}>
        <label className="field">
          <span>Réapprovisionner un article en pharmacie (optionnel)</span>
          <select value={restockItemId} onChange={(event) => setRestockItemId(event.target.value)}>
            <option value="">Ne pas créditer automatiquement le stock</option>
            {data.stocks.map((s) => (
              <option key={s.id} value={s.id}>{s.name} (actuel : {s.quantity} {s.unit})</option>
            ))}
          </select>
        </label>
        <p className="form-help">Si vous sélectionnez un article, +{receiving?.quantity || 0} unités seront ajoutées automatiquement à son stock.</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={() => setReceiving(null)}>Annuler</button>
          <button className="btn btn-primary" disabled={saving}>{saving ? "Validation..." : "Confirmer la réception"}</button>
        </div>
      </form>
    </Modal>
  </div>;
}

function HospitalFinances({ data, act }: ScreenProps) {
  const paid = data.payments.filter((item) => item.status === "payé");
  const pending = data.payments.filter((item) => item.status === "en attente");
  const [tab, setTab] = useState<"toutes" | "attente" | "payees">("toutes");
  const [query, setQuery] = useState("");
  const [invoice, setInvoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ patientId: "", title: "", amount: "" });
  const [paymentId, setPaymentId] = useState<number | null>(null);
  const [paymentForm, setPaymentForm] = useState({ provider: "Espèces", reference: "" });
  const list = [...data.payments]
    .filter((item) => tab === "toutes" || (tab === "attente" ? item.status === "en attente" : item.status === "payé"))
    .filter((item) => {
      if (!query.trim()) return true;
      const patient = data.users.find((u) => u.id === item.patientId);
      return `${patient?.fullName || ""} ${item.title} ${item.reference || ""} ${item.provider || ""}`.toLowerCase().includes(query.toLowerCase());
    })
    .reverse();
  const submit = async (event: FormEvent) => { event.preventDefault(); setSaving(true); try { await act("createInvoice", { ...form, patientId: Number(form.patientId), amount: Number(form.amount) }); setInvoice(false); setForm({ patientId: "", title: "", amount: "" }); } catch {} finally { setSaving(false); } };
  const record = async (event: FormEvent) => { event.preventDefault(); if (!paymentId) return; setSaving(true); try { await act("recordPayment", { id: paymentId, ...paymentForm }); setPaymentId(null); setPaymentForm({ provider: "Espèces", reference: "" }); } catch {} finally { setSaving(false); } };
  return <div><PageHeading eyebrow="GESTION FINANCIÈRE" title="Ventes & finances" subtitle="Suivez les paiements et enregistrez les règlements reçus." action={<div className="table-actions"><button className="btn btn-outline" type="button" onClick={() => window.print()}><Printer size={16} />Imprimer</button><button className="btn btn-primary" onClick={() => setInvoice(true)}><Plus size={17} />Créer une facture</button></div>} /><div className="metrics-grid three"><MetricCard icon={Wallet} label="Revenus encaissés" value={money(paid.reduce((sum, item) => sum + item.amount, 0))} sub="Factures réglées" tone="mint" /><MetricCard icon={FileText} label="En attente" value={money(pending.reduce((sum, item) => sum + item.amount, 0))} sub={`${pending.length} facture(s) à régler`} tone="orange" /><MetricCard icon={Activity} label="Transactions" value={data.payments.length} sub="Dans votre établissement" tone="blue" /></div><section className="card card-pad"><div className="section-heading"><div><h2>Transactions récentes</h2><p>Factures émises et paiements reçus</p></div><SearchField value={query} onChange={setQuery} placeholder="Patient, libellé ou référence..." /></div><div className="tabs">{([["toutes", `Toutes (${data.payments.length})`], ["attente", `En attente (${pending.length})`], ["payees", `Payées (${paid.length})`]] as const).map(([key, label]) => <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>)}</div><div className="table-wrap"><table className="data-table"><thead><tr><th scope="col">PATIENT</th><th scope="col">LIBELLÉ</th><th scope="col">MONTANT</th><th scope="col">DATE</th><th scope="col">MODE</th><th scope="col">STATUT</th><th scope="col">ACTION</th></tr></thead><tbody>{list.map((payment) => <tr key={payment.id}><td><strong>{data.users.find((user) => user.id === payment.patientId)?.fullName || "Patient"}</strong></td><td>{payment.title}</td><td><strong>{money(payment.amount)}</strong></td><td>{shortDate(payment.createdAt)}</td><td>{payment.provider || "—"}</td><td><StatusBadge status={payment.status} /></td><td>{payment.status === "en attente" ? <button className="btn btn-outline btn-sm" onClick={() => { setPaymentId(payment.id); setPaymentForm({ provider: "Espèces", reference: "" }); }}>Enregistrer un paiement</button> : <span className="muted-small">{payment.reference || "—"}</span>}</td></tr>)}</tbody></table>{!list.length && <EmptyState icon={Wallet} title="Aucune transaction" />}</div></section>
    <Modal open={invoice} onClose={() => setInvoice(false)} title="Créer une facture" subtitle="Le patient sera notifié immédiatement."><form className="form-stack" onSubmit={submit}><label className="field"><span>Patient</span><select value={form.patientId} onChange={(event) => setForm({ ...form, patientId: event.target.value })} required><option value="">Choisir un patient</option>{data.users.filter((user) => user.role === "patient").map((patient) => <option key={patient.id} value={patient.id}>{patient.fullName}</option>)}</select></label><label className="field"><span>Libellé</span><input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Ex. Consultation spécialisée" required /></label><label className="field"><span>Montant (FCFA)</span><input type="number" min="1" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} required /></label><div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setInvoice(false)}>Annuler</button><button className="btn btn-primary" disabled={saving}>Envoyer la facture</button></div></form></Modal>
    <Modal open={Boolean(paymentId)} onClose={() => setPaymentId(null)} title="Enregistrer un paiement" subtitle="Confirmez uniquement un paiement réellement reçu." size="small"><form className="form-stack" onSubmit={record}><label className="field"><span>Moyen de paiement</span><select value={paymentForm.provider} onChange={(event) => setPaymentForm({ ...paymentForm, provider: event.target.value })}><option>Espèces</option><option>Virement</option><option>Mobile Money (hors ligne)</option><option>Chèque</option></select></label><label className="field"><span>Référence / reçu *</span><input value={paymentForm.reference} onChange={(event) => setPaymentForm({ ...paymentForm, reference: event.target.value })} placeholder="Numéro de reçu ou référence" required /></label><button className="btn btn-primary btn-full" disabled={saving}>{saving ? "Enregistrement..." : "Valider le paiement"}</button></form></Modal></div>;
}

function HospitalBlood({ data, act }: ScreenProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [units, setUnits] = useState(0);
  const [saving, setSaving] = useState(false);
  const [donationTab, setDonationTab] = useState<"tous" | "planifies" | "effectues">("tous");
  const [busyDonationId, setBusyDonationId] = useState<number | null>(null);
  const item = data.bloodStocks.find((stock) => stock.id === selected);
  const submit = async (event: FormEvent) => { event.preventDefault(); setSaving(true); try { await act("updateBloodStock", { id: selected, units }); setSelected(null); } catch {} finally { setSaving(false); } };
  const handleDonation = async (id: number, status: "effectué" | "annulé", creditStock: boolean) => {
    if (status === "annulé" && !window.confirm("Annuler ce rendez-vous de don de sang ?")) return;
    setBusyDonationId(id);
    try { await act("updateDonationStatus", { id, status, creditStock }); } catch {} finally { setBusyDonationId(null); }
  };
  const low = data.bloodStocks.filter((stock) => stock.units < stock.minUnits);
  const donations = [...data.donations]
    .reverse()
    .filter((d) => donationTab === "tous" || (donationTab === "planifies" ? d.status === "planifié" : d.status === "effectué"));

  return <div>
    <PageHeading eyebrow="BANQUE DE SANG" title="Stock de sang" subtitle="Suivez les réserves par groupe sanguin, validez les dons et anticipez les besoins." />
    <div className="blood-summary" data-rise><div className="blood-summary-icon"><Droplets size={28} /></div><div><strong>{data.bloodStocks.reduce((sum, stock) => sum + stock.units, 0)} poches disponibles</strong><p>{low.length} groupe{low.length > 1 ? "s" : ""} sous le seuil de sécurité</p></div><span className="blood-summary-badge">Actualisé en temps réel</span></div>
    <div className="blood-grid">{data.bloodStocks.map((stock) => { const percent = Math.min(100, Math.round(stock.units / Math.max(stock.minUnits * 2, 1) * 100)); const isLow = stock.units < stock.minUnits; return <button className={`blood-card ${isLow ? "low" : ""}`} key={stock.id} data-rise onClick={() => { setSelected(stock.id); setUnits(stock.units); }}><div className="blood-card-top"><Droplets size={22} /><span>{isLow ? "Stock faible" : "Disponible"}</span></div><strong>{stock.bloodGroup}</strong><p><b>{stock.units}</b> poches disponibles</p><div className="progress-track"><i style={{ width: `${percent}%` }} /></div><small>Seuil min. : {stock.minUnits} poches</small></button>; })}</div>
    <section className="card card-pad">
      <SectionHeading title="Dons de sang" subtitle="Validez la collecte des dons planifiés pour créditer automatiquement la banque" />
      <div className="tabs">
        {([["tous", `Tous (${data.donations.length})`], ["planifies", `Planifiés (${data.donations.filter((d) => d.status === "planifié").length})`], ["effectues", `Effectués (${data.donations.filter((d) => d.status === "effectué").length})`]] as const).map(([key, label]) => (
          <button key={key} className={donationTab === key ? "active" : ""} onClick={() => setDonationTab(key)}>{label}</button>
        ))}
      </div>
      {donations.length ? donations.map((donation) => {
        const donor = data.users.find((user) => user.id === donation.patientId);
        return <div className="donation-row" key={donation.id}>
          <div className="list-icon rose"><Droplets size={18} /></div>
          <div>
            <strong>{donor?.fullName || "Donneur"}</strong>
            <span>{shortDate(donation.donatedAt)} · {donor?.bloodGroup || "Groupe non renseigné"}</span>
          </div>
          <StatusBadge status={donation.status} />
          {donation.status === "planifié" && (
            <div className="table-actions">
              <button type="button" className="btn btn-primary btn-sm" disabled={busyDonationId === donation.id} onClick={() => handleDonation(donation.id, "effectué", true)}>
                Confirmer don {donor?.bloodGroup ? `(+1 ${donor.bloodGroup})` : ""}
              </button>
              <button type="button" className="btn btn-outline btn-sm" disabled={busyDonationId === donation.id} onClick={() => handleDonation(donation.id, "annulé", false)}>
                Annuler
              </button>
            </div>
          )}
        </div>;
      }) : <EmptyState icon={Droplets} title="Aucun don dans cette catégorie" />}
    </section>
    <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`Stock ${item?.bloodGroup || ""}`} subtitle="Actualisez le nombre de poches disponibles."><form className="form-stack" onSubmit={submit}><label className="field"><span>Poches disponibles</span><input type="number" min="0" value={units} onChange={(event) => setUnits(Number(event.target.value))} required /></label>{item && units < item.minUnits && <div className="form-warning"><AlertCircle size={16} />Quantité sous le seuil de sécurité ({item.minUnits} poches).</div>}<div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setSelected(null)}>Annuler</button><button className="btn btn-primary" disabled={saving}>Enregistrer</button></div></form></Modal>
  </div>;
}

function HospitalReports({ data }: ScreenProps) {
  const hospital = data.hospitals.find((item) => item.id === data.user.hospitalId);
  const months = Array.from({ length: 6 }, (_, index) => { const date = new Date(); date.setMonth(date.getMonth() - (5 - index)); return date; });
  const values = months.map((month) => data.appointments.filter((item) => { const date = new Date(item.scheduledAt); return date.getMonth() === month.getMonth() && date.getFullYear() === month.getFullYear(); }).length);
  return <div><PageHeading eyebrow="ANALYSE & RAPPORTS" title="Rapports d’activité" subtitle="Une vision claire de la performance de votre établissement." action={<a className="btn btn-primary" href="/api/export?type=report"><Download size={17} />Exporter en PDF</a>} /><div className="report-header" data-rise><div><span>RAPPORT D’ACTIVITÉ</span><h2>{hospital?.shortName || "Établissement"}</h2><p>Indicateurs actualisés · {shortDate(new Date())}</p></div><FileBarChart2 size={72} /></div><div className="metrics-grid three"><MetricCard icon={Users} label="Patients suivis" value={new Set(data.appointments.map((item) => item.patientId)).size} sub="Dans le réseau de soins" tone="blue" /><MetricCard icon={CalendarDays} label="Rendez-vous" value={data.appointments.length} sub="Toutes périodes" tone="purple" /><MetricCard icon={Wallet} label="Revenus" value={money(data.payments.filter((item) => item.status === "payé").reduce((sum, item) => sum + item.amount, 0))} sub="Paiements validés" tone="mint" /></div><div className="dashboard-columns"><section className="card card-pad"><SectionHeading title="Évolution des rendez-vous" subtitle="Au cours des six derniers mois" /><MiniBars values={values} labels={months.map((month) => new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(month).replace(".", ""))} /></section><section className="card card-pad"><SectionHeading title="Capacité hospitalière" subtitle="Occupation par service" />{data.services.map((service) => <div className="report-service" key={service.id}><div><strong>{service.name}</strong><span>{service.bedsOccupied}/{service.bedsTotal} lits</span></div><div className="progress-track"><i style={{ width: `${service.bedsTotal ? service.bedsOccupied / service.bedsTotal * 100 : 0}%` }} /></div></div>)}</section></div></div>;
}

function HospitalAudit({ data }: ScreenProps) { return <div><PageHeading eyebrow="SÉCURITÉ" title="Journal d’audit" subtitle="Historique des actions effectuées dans votre établissement." /><div className="audit-intro"><ShieldCheck size={24} /><div><strong>Actions tracées</strong><p>Les accès et modifications sont enregistrés pour assurer la transparence.</p></div></div><section className="card card-pad"><SectionHeading title="Activités récentes" /><AuditTimeline logs={data.audit} users={[data.user, ...data.users, ...data.doctors.map((doctor) => ({ ...data.user, id: doctor.userId, fullName: doctor.name }))]} /></section></div>; }

function HospitalSettings({ data }: ScreenProps) { const hospital = data.hospitals.find((item) => item.id === data.user.hospitalId); return <div><PageHeading eyebrow="ÉTABLISSEMENT" title="Paramètres" subtitle="Informations de votre établissement et sécurité de l’accès." /><div className="settings-layout"><div className="card card-pad"><SectionHeading title="Informations de l’établissement" /><div className="settings-avatar-row"><div className="list-icon mint" style={{ width: 56, height: 56 }}><Building2 size={27} /></div><div><strong>{hospital?.name}</strong><span>{hospital?.type} · {hospital?.city}</span></div></div><div className="profile-details"><div><span>Adresse</span><strong>{hospital?.address}</strong></div><div><span>Téléphone</span><strong>{hospital?.phone}</strong></div><div><span>Email de gestion</span><strong>{data.user.email}</strong></div><div><span>Capacité totale</span><strong>{hospital?.bedsTotal} lits</strong></div></div></div><div className="settings-side"><div className="card card-pad"><SectionHeading title="Thème" subtitle="Choisissez l’apparence de votre espace" /><ThemeMenuSwitch /></div><div className="card card-pad"><SectionHeading title="Sécurité du compte" /><div className="setting-option"><div className="list-icon mint"><ShieldCheck size={20} /></div><div><strong>Double authentification</strong><span>Non proposée par la plateforme</span></div><StatusBadge status="inactif" /></div><p className="setting-note">La validation des nouveaux médecins et établissements est assurée par l’administration BTCsanté+.</p></div></div></div></div>; }
