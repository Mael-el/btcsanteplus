import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ArrowLeft, ExternalLink, MapPin, Phone } from "lucide-react";
import { db } from "@/db";
import { directoryProfessionals, healthFacilityListings as facilities } from "@/db/schema";
import styles from "../annuaire.module.css";

export const dynamic = "force-dynamic";
const roles: Record<string, string> = { doctor: "Médecin", nurse: "Infirmier ou infirmière", pharmacist: "Pharmacien ou pharmacienne", midwife: "Sage-femme", laboratory: "Professionnel de laboratoire" };
function safeLink(value: string | null) { if (!value) return null; try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password ? url.href : null; } catch { return null; } }
function tel(value: string | null) { return value && /^\+?[\d ()-]{8,40}$/.test(value) ? value.replace(/[ ()-]/g, "") : null; }
function formatDate(value: string) { const date = new Date(`${value.slice(0, 10)}T12:00:00Z`); return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" }).format(date); }
export default async function FacilityDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,8}$/.test(id)) notFound();
  const [place] = await db.select().from(facilities).where(eq(facilities.id, Number(id))).limit(1);
  if (!place) notFound();
  const people = await db.select().from(directoryProfessionals).where(eq(directoryProfessionals.facilityId, place.id)).orderBy(asc(directoryProfessionals.fullName)).limit(200);
  const source = safeLink(place.sourceUrl), number = tel(place.phone);
  const geo = place.latitude !== null && place.longitude !== null ? `https://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=17/${place.latitude}/${place.longitude}` : null;
  return <main className={styles.page}><div className={styles.container}>
    <Link href="/annuaire" className={styles.back}><ArrowLeft size={15} /> Retour à l’annuaire</Link>
    <div className={styles.intro} data-rise><p className={styles.eyebrow}>FICHE DE L’ÉTABLISSEMENT</p><h1>{place.name || "Nom non renseigné"}</h1><p>Les informations ci-dessous sont issues des sources indiquées et peuvent évoluer.</p></div>
    <div className={styles.grid}><article className={styles.card} data-rise><span className={styles.tag}>COORDONNÉES</span><p><MapPin size={15} /> {place.address || place.city || place.locality || "Adresse et ville non renseignées"}</p><p><Phone size={15} /> {number ? <a href={`tel:${number}`}>{place.phone}</a> : "Téléphone non renseigné"}</p><p>Horaires : {place.openingHours || "non renseignés"}</p><p className={styles.caution}>Activité et horaires à confirmer</p><p className={styles.source}>{place.sourceName} · source datée du {formatDate(place.sourceSnapshotDate)} · {place.sourceLicense}{source && <> · <a href={source} target="_blank" rel="noreferrer">Source <ExternalLink size={12} /></a></>}{geo && <> · <a href={geo} target="_blank" rel="noreferrer">Carte <ExternalLink size={12} /></a></>}</p></article></div>
    <div className={styles.resultHeader}><div><p className={styles.eyebrow}>ÉQUIPE RÉFÉRENCÉE</p><h2>Professionnels associés</h2></div></div>
    {people.length ? <div className={styles.grid}>{people.map((person) => { const personSource = safeLink(person.sourceUrl), personPhone = tel(person.publicPhone); return <article className={styles.card} key={person.id} data-rise><span className={styles.tag}>{roles[person.profession] || "Professionnel de santé"}</span><h3>{person.fullName}</h3><p>{person.specialty || "Spécialité non renseignée"}</p><p><Phone size={15} /> {personPhone ? <a href={`tel:${personPhone}`}>{person.publicPhone}</a> : "Téléphone professionnel non renseigné"}</p><p className={styles.source}>Affectation confirmée le {formatDate(person.confirmedOn)} · {person.sourceName}{personSource && <> · <a href={personSource} target="_blank" rel="noreferrer">Source <ExternalLink size={12} /></a></>}</p></article>; })}</div> : <div className={styles.empty}><strong>Aucun professionnel référencé pour cet établissement.</strong><p>Cela ne signifie pas que l’établissement ne dispose pas de personnel : les affectations doivent être confirmées avant publication.</p></div>}
    {people.length === 200 && <p className={styles.empty}>Seuls les 200 premiers professionnels sont affichés.</p>}
    <footer className={styles.footer}>Vérifiez l’activité, les coordonnées et la disponibilité auprès de l’établissement. Données OpenStreetMap © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">contributeurs OpenStreetMap</a>, licence ODbL. Les professionnels affichés ne sont pas nécessairement réservables sur BTCsanté+.</footer>
  </div></main>;
}
