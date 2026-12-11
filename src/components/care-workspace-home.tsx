"use client";

import { ArrowRight, BedDouble, CalendarDays, ClipboardList, FileBarChart2, Package, Pill, ScanLine, ShieldCheck, Stethoscope, Users, Wallet } from "lucide-react";
import type { ScreenProps } from "@/components/shared";
import styles from "./care-workspace-home.module.css";

const datetime = (value: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export function DoctorWorkspaceHome({ data, go, setSelectedPatientId }: ScreenProps) {
  const now = new Date(data.serverTime);
  const appointments = [...data.appointments]
    .filter((item) => item.status === "confirmé" && new Date(item.scheduledAt).getTime() >= now.getTime())
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const today = appointments.filter((item) => new Date(item.scheduledAt).toDateString() === now.toDateString());
  const consentedPatients = data.users.filter((item) => item.role === "patient");
  const consentedIds = new Set(consentedPatients.map((item) => item.id));

  return (
    <div className={styles.home}>
      <div className={styles.welcome} data-rise>
        <div>
          <p className={styles.eyebrow}>ESPACE MÉDECIN</p>
          <h1>Bonjour, {data.user.fullName}.</h1>
          <p>Vos indicateurs réels du jour et vos accès directs.</p>
        </div>
        <span><CalendarDays size={16} />{new Intl.DateTimeFormat("fr-FR", { dateStyle: "full" }).format(now)}</span>
      </div>

      <div className={styles.summaryStrip}>
        <button type="button" className={styles.summaryTile} onClick={() => go("agenda")}>
          <span><CalendarDays size={20} /></span>
          <div><strong>{today.length}</strong><span>Aujourd’hui</span></div>
        </button>
        <button type="button" className={styles.summaryTile} onClick={() => go("agenda")}>
          <span><Stethoscope size={20} /></span>
          <div><strong>{appointments.length}</strong><span>Rendez-vous à venir</span></div>
        </button>
        <button type="button" className={styles.summaryTile} onClick={() => go("patients")}>
          <span><Users size={20} /></span>
          <div><strong>{consentedPatients.length}</strong><span>Patients autorisés</span></div>
        </button>
        <button type="button" className={styles.summaryTile} onClick={() => go("prescriptions")}>
          <span><Pill size={20} /></span>
          <div><strong>{data.prescriptions.length}</strong><span>Ordonnances</span></div>
        </button>
      </div>

      <div className={styles.layout}>
        <div className={styles.column}>
          <section className={styles.feature} data-rise>
            <span className={styles.icon}><CalendarDays size={20} /></span>
            <p className={styles.eyebrow}>PRIORITÉ DU JOUR</p>
            <h2>{today.length ? `${today.length} rendez-vous prévu${today.length > 1 ? "s" : ""} aujourd’hui` : "Votre journée de soins"}</h2>
            <p>{today.length ? "Ouvrez votre agenda ou démarrez une consultation pour un patient ayant donné son accord." : "Aucun rendez-vous prévu aujourd’hui. Vous pouvez consulter un patient autorisé ou vérifier un NPI."}</p>
            <div className={styles.actions}>
              <button className={styles.primary} onClick={() => go("consultations")}>Nouvelle consultation <ArrowRight size={16} /></button>
              <button className={styles.link} onClick={() => go("agenda")}>Voir mon agenda</button>
            </div>
          </section>

          <section className={styles.card} data-rise>
            <div className={styles.head}>
              <div>
                <p className={styles.eyebrow}>PROCHAINS PASSAGES</p>
                <h2>Rendez-vous confirmés à venir</h2>
              </div>
              <button className={styles.link} onClick={() => go("agenda")}>Tout voir <ArrowRight size={15} /></button>
            </div>
            {appointments.length ? (
              <div className={styles.list}>
                {appointments.slice(0, 4).map((item) => {
                  const patient = consentedIds.has(item.patientId) ? consentedPatients.find((user) => user.id === item.patientId) : undefined;
                  return (
                    <div className={styles.row} key={item.id}>
                      <span className={styles.icon}><CalendarDays size={17} /></span>
                      <div>
                        <strong>{patient?.fullName || "Consentement patient requis"}</strong>
                        <p>{datetime(item.scheduledAt)}</p>
                      </div>
                      <div className={styles.rowActions}>
                        <button type="button" className={styles.rowPill} onClick={() => go("agenda")}>Agenda</button>
                        {patient ? (
                          <button type="button" className={`${styles.rowPill} ${styles.rowPillPrimary}`} onClick={() => { setSelectedPatientId(item.patientId); go("consultations"); }}>Consulter</button>
                        ) : (
                          <button type="button" className={styles.rowPill} onClick={() => go("identity")}>Vérifier NPI</button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className={styles.empty}>Aucun rendez-vous confirmé à venir dans les données chargées.</p>
            )}
          </section>
        </div>

        <aside className={styles.column}>
          <section className={styles.card} data-rise="right">
            <p className={styles.eyebrow}>ACCÈS RAPIDES</p>
            <h2>Dossiers & vérifications</h2>
            <div className={styles.links}>
              <button onClick={() => go("patients")}><Users size={18} /> Mes patients autorisés <ArrowRight size={15} /></button>
              <button onClick={() => go("prescriptions")}><ClipboardList size={18} /> Mes ordonnances <ArrowRight size={15} /></button>
              <button onClick={() => go("identity")}><ScanLine size={18} /> Vérifier un NPI / demander l’accès <ArrowRight size={15} /></button>
              <button onClick={() => go("audit")}><ShieldCheck size={18} /> Journal d’audit <ArrowRight size={15} /></button>
            </div>
          </section>
          <div className={styles.notice} data-rise="right">
            <ShieldCheck size={20} />
            <div>
              <strong>Rappel confidentialité</strong>
              <p>Seuls les patients ayant accordé leur consentement actif sont consultables. Chaque accès est journalisé.</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function HospitalWorkspaceHome({ data, go }: ScreenProps) {
  const hospital = data.hospitals.find((item) => item.id === data.user.hospitalId);
  const now = new Date(data.serverTime);
  const upcoming = [...data.appointments]
    .filter((item) => item.status === "confirmé" && new Date(item.scheduledAt).getTime() >= now.getTime())
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const low = data.stocks.filter((item) => item.quantity <= item.minQuantity);
  const nearExpiry = data.stocks.filter((item) => item.expiryDate && new Date(item.expiryDate).getTime() < now.getTime() + 30 * 86400000);
  const uniqueAlertIds = new Set([...low, ...nearExpiry].map((item) => item.id));
  const bedsTotal = data.services.length > 0
    ? data.services.reduce((sum, item) => sum + item.bedsTotal, 0)
    : (hospital?.bedsTotal ?? 0);
  const bedsOccupied = data.services.length > 0
    ? data.services.reduce((sum, item) => sum + item.bedsOccupied, 0)
    : (hospital?.bedsOccupied ?? 0);
  const availableBeds = Math.max(0, bedsTotal - bedsOccupied);
  const pendingBills = data.payments.filter((item) => item.status === "en attente").length;
  const consentedPatients = data.users.filter((item) => item.role === "patient");

  return (
    <div className={styles.home}>
      <div className={styles.welcome} data-rise>
        <div>
          <p className={styles.eyebrow}>ESPACE ÉTABLISSEMENT</p>
          <h1>{hospital?.shortName || "Votre établissement"}</h1>
          <p>Vue coordonnée de vos rendez-vous, lits, stocks et facturation.</p>
        </div>
        <span><CalendarDays size={16} />{new Intl.DateTimeFormat("fr-FR", { dateStyle: "full" }).format(now)}</span>
      </div>

      <div className={styles.summaryStrip}>
        <button type="button" className={styles.summaryTile} onClick={() => go("patients")}>
          <span><CalendarDays size={20} /></span>
          <div><strong>{upcoming.length}</strong><span>Rendez-vous à venir</span></div>
        </button>
        <button type="button" className={styles.summaryTile} onClick={() => go("services")}>
          <span><BedDouble size={20} /></span>
          <div><strong>{bedsTotal > 0 ? `${availableBeds} / ${bedsTotal}` : "—"}</strong><span>Lits disponibles</span></div>
        </button>
        <button type="button" className={`${styles.summaryTile} ${uniqueAlertIds.size > 0 ? styles.summaryTileAlert : ""}`} onClick={() => go("pharmacy")}>
          <span><Package size={20} /></span>
          <div><strong>{uniqueAlertIds.size}</strong><span>Alertes pharmacie</span></div>
        </button>
        <button type="button" className={styles.summaryTile} onClick={() => go("finances")}>
          <span><Wallet size={20} /></span>
          <div><strong>{pendingBills}</strong><span>Factures en attente</span></div>
        </button>
      </div>

      <div className={styles.layout}>
        <div className={styles.column}>
          <section className={styles.feature} data-rise>
            <span className={styles.icon}><Stethoscope size={20} /></span>
            <p className={styles.eyebrow}>GESTION QUOTIDIENNE</p>
            <h2>Dossiers patients et suivi de l’activité</h2>
            <p>Toutes les rubriques de votre établissement sont synchronisées avec ces indicateurs.</p>
            <div className={styles.actions}>
              <button className={styles.primary} onClick={() => go("patients")}>Dossiers patients ({consentedPatients.length}) <ArrowRight size={16} /></button>
              <button className={styles.link} onClick={() => go("finances")}>Ventes & finances</button>
            </div>
          </section>

          <section className={styles.card} data-rise>
            <div className={styles.head}>
              <div>
                <p className={styles.eyebrow}>RENDEZ-VOUS</p>
                <h2>À venir dans l’établissement</h2>
              </div>
              <button className={styles.link} onClick={() => go("patients")}>Patients autorisés <ArrowRight size={15} /></button>
            </div>
            {upcoming.length ? (
              <div className={styles.list}>
                {upcoming.slice(0, 4).map((item) => {
                  const patient = consentedPatients.find((user) => user.id === item.patientId);
                  return (
                    <div className={styles.row} key={item.id}>
                      <span className={styles.icon}><CalendarDays size={17} /></span>
                      <div>
                        <strong>{patient?.fullName || "Consentement établissement requis"}</strong>
                        <p>{datetime(item.scheduledAt)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className={styles.empty}>Aucun rendez-vous confirmé à venir dans les données chargées.</p>
            )}
          </section>
        </div>

        <aside className={styles.column}>
          <section className={styles.card} data-rise="right">
            <p className={styles.eyebrow}>POINTS D’ATTENTION</p>
            <h2>À vérifier aujourd’hui</h2>
            <div className={styles.links}>
              <button onClick={() => go("pharmacy")}><Package size={18} /> {low.length} article{low.length === 1 ? "" : "s"} sous le seuil de stock <ArrowRight size={15} /></button>
              <button onClick={() => go("pharmacy")}><ClipboardList size={18} /> {nearExpiry.length} article{nearExpiry.length === 1 ? "" : "s"} proche péremption <ArrowRight size={15} /></button>
              <button onClick={() => go("services")}><BedDouble size={18} /> {bedsTotal > 0 ? `${bedsOccupied} / ${bedsTotal} lits occupés` : "Services et lits"} <ArrowRight size={15} /></button>
              <button onClick={() => go("identity")}><ScanLine size={18} /> Rechercher un NPI patient <ArrowRight size={15} /></button>
            </div>
            <p className={styles.note}>Chiffres synchronisés avec vos services, votre inventaire et votre facturation.</p>
          </section>
          <div className={styles.notice} data-rise="right">
            <ShieldCheck size={20} />
            <div>
              <strong>Confidentialité</strong>
              <p>La consultation d’un dossier dépend d’une prise en charge ou d’un consentement actif du patient.</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function AdminWorkspaceHome({ data, go }: ScreenProps) {
  const access = data.requests.filter((item) => item.status === "en attente").length;
  const payments = data.subscriptionPayments.filter((item) => item.status === "en attente").length;
  const rights = data.privacyRequests.filter((item) => item.status === "en attente").length;
  const hospitalsCount = data.hospitals.filter((item) => item.isActive).length;

  return (
    <div className={styles.home}>
      <div className={styles.welcome} data-rise>
        <div>
          <p className={styles.eyebrow}>ADMINISTRATION BTCsanté+</p>
          <h1>Bonjour, {data.user.fullName}.</h1>
          <p>Files de validation en temps réel et supervision du réseau.</p>
        </div>
      </div>

      <div className={styles.summaryStrip}>
        <button type="button" className={`${styles.summaryTile} ${access > 0 ? styles.summaryTileAlert : ""}`} onClick={() => go("access")}>
          <span><ShieldCheck size={20} /></span>
          <div><strong>{access}</strong><span>Demandes d’accès</span></div>
        </button>
        <button type="button" className={`${styles.summaryTile} ${payments > 0 ? styles.summaryTileAlert : ""}`} onClick={() => go("subscription-payments")}>
          <span><Wallet size={20} /></span>
          <div><strong>{payments}</strong><span>Abonnements à valider</span></div>
        </button>
        <button type="button" className={`${styles.summaryTile} ${rights > 0 ? styles.summaryTileAlert : ""}`} onClick={() => go("privacy")}>
          <span><ClipboardList size={20} /></span>
          <div><strong>{rights}</strong><span>Droits patients</span></div>
        </button>
        <button type="button" className={styles.summaryTile} onClick={() => go("hospitals")}>
          <span><BedDouble size={20} /></span>
          <div><strong>{hospitalsCount}</strong><span>Établissements actifs</span></div>
        </button>
      </div>

      <div className={styles.layout}>
        <div className={styles.column}>
          <section className={styles.feature} data-rise>
            <span className={styles.icon}><ShieldCheck size={20} /></span>
            <p className={styles.eyebrow}>À EXAMINER EN PRIORITÉ</p>
            <h2>{access} demande{access === 1 ? "" : "s"} d’accès en attente</h2>
            <p>Vérifiez l’identité, le rôle et l’établissement avant toute approbation.</p>
            <div className={styles.actions}>
              <button className={styles.primary} onClick={() => go("access")}>Examiner les demandes <ArrowRight size={16} /></button>
              <button className={styles.link} onClick={() => go("subscription-payments")}>Valider les abonnements</button>
            </div>
          </section>

          <section className={styles.card} data-rise="right">
            <p className={styles.eyebrow}>GESTION</p>
            <h2>Suivi des demandes</h2>
            <div className={styles.links}>
              <button onClick={() => go("subscription-payments")}><ClipboardList size={18} /> {payments} paiement{payments === 1 ? "" : "s"} d’abonnement en attente <ArrowRight size={15} /></button>
              <button onClick={() => go("privacy")}><ShieldCheck size={18} /> {rights} demande{rights === 1 ? "" : "s"} de droits en attente <ArrowRight size={15} /></button>
            </div>
            <p className={styles.note}>D’après les données chargées. Consultez chaque rubrique pour traiter les demandes.</p>
          </section>
        </div>

        <aside className={styles.column}>
          <section className={styles.card} data-rise="right">
            <p className={styles.eyebrow}>ACCÈS RAPIDES</p>
            <h2>Gérer le réseau</h2>
            <div className={styles.links}>
              <button onClick={() => go("users")}><Users size={18} /> Comptes utilisateurs <ArrowRight size={15} /></button>
              <button onClick={() => go("hospitals")}><BedDouble size={18} /> Établissements <ArrowRight size={15} /></button>
              <button onClick={() => go("statistics")}><FileBarChart2 size={18} /> Statistiques <ArrowRight size={15} /></button>
              <button onClick={() => go("audit")}><ShieldCheck size={18} /> Journal d’audit <ArrowRight size={15} /></button>
            </div>
          </section>
          <div className={styles.notice} data-rise="right">
            <ShieldCheck size={20} />
            <div>
              <strong>Vérification avant activation</strong>
              <p>L’accès au secrétariat nécessite un rattachement confirmé à un établissement actif.</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
