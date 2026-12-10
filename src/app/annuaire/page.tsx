import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { and, asc, count, eq, ilike, ne, or, sql } from "drizzle-orm";
import { ArrowLeft, ArrowRight, ExternalLink, MapPin, Phone, Search, ShieldCheck } from "lucide-react";
import { db } from "@/db";
import { directoryProfessionals, healthFacilityListings as facilities } from "@/db/schema";
import styles from "./annuaire.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Annuaire de santé au Bénin — BTCsanté+", description: "Recherchez des établissements de santé, pharmacies, laboratoires et professionnels référencés." };
const filters = [
  { id: "all", label: "Tous les lieux" }, { id: "facility", label: "Structures de santé" },
  { id: "hospital", label: "Hôpitaux" }, { id: "pharmacy", label: "Pharmacies" }, { id: "laboratory", label: "Laboratoires" },
  { id: "professional", label: "Professionnels" },
] as const;
const categories: Record<string, string> = { hospital: "Hôpital ou centre de soins", clinic: "Clinique", centre: "Centre de santé", pharmacy: "Pharmacie", laboratory: "Laboratoire", doctor: "Cabinet médical", doctors: "Cabinet médical", dentist: "Cabinet dentaire", nurse: "Soins infirmiers", yes: "Structure de santé" };
const roles: Record<string, string> = { doctor: "Médecin", nurse: "Infirmier ou infirmière", pharmacist: "Pharmacien ou pharmacienne", midwife: "Sage-femme", laboratory: "Professionnel de laboratoire" };
const pageSize = 24;
function safeLink(value: string | null) {
  if (!value) return null;
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password ? url.href : null; } catch { return null; }
}
function tel(value: string | null) { return value && /^\+?[\d ()-]{8,40}$/.test(value) ? value.replace(/[ ()-]/g, "") : null; }
function formatDate(value: string) { const date = new Date(`${value.slice(0, 10)}T12:00:00Z`); return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" }).format(date); }
function href(filter: string, query: string, page = 1) {
  const params = new URLSearchParams(); if (filter !== "all") params.set("type", filter); if (query) params.set("q", query); if (page > 1) params.set("page", String(page));
  return `/annuaire${params.size ? `?${params}` : ""}`;
}

export default async function DirectoryPage({ searchParams }: { searchParams: Promise<{ type?: string; q?: string; page?: string }> }) {
  const params = await searchParams;
  const type = filters.some((item) => item.id === params.type) ? params.type! : "all";
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const number = Number(params.page || "1");
  const page = Number.isInteger(number) ? Math.max(1, Math.min(number, 10000)) : 1;
  const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const placeSearch = query ? or(ilike(facilities.name, pattern), ilike(facilities.city, pattern), ilike(facilities.locality, pattern), ilike(facilities.address, pattern)) : undefined;
  const category = type === "hospital" ? eq(facilities.category, "hospital") : type === "pharmacy" ? eq(facilities.kind, "pharmacy") : type === "laboratory" ? eq(facilities.category, "laboratory") : type === "facility" ? and(eq(facilities.kind, "facility"), ne(facilities.category, "laboratory")) : undefined;
  const where = and(category, placeSearch);
  const professionalSearch = query ? or(ilike(directoryProfessionals.fullName, pattern), ilike(directoryProfessionals.specialty, pattern), ilike(facilities.name, pattern), ilike(facilities.city, pattern)) : undefined;
  const offset = (page - 1) * pageSize;
  const professional = type === "professional";
  const [placeRows, personRows, placeCount, personCount] = await Promise.all([
    professional ? Promise.resolve([]) : db.select({ id: facilities.id, name: facilities.name, category: facilities.category, kind: facilities.kind, city: facilities.city, locality: facilities.locality, address: facilities.address, phone: facilities.phone, latitude: facilities.latitude, longitude: facilities.longitude, sourceName: facilities.sourceName, sourceUrl: facilities.sourceUrl, sourceLicense: facilities.sourceLicense, sourceDate: facilities.sourceSnapshotDate }).from(facilities).where(where).orderBy(sql`${facilities.name} ASC NULLS LAST`, asc(facilities.id)).limit(pageSize).offset(offset),
    professional ? db.select({ id: directoryProfessionals.id, name: directoryProfessionals.fullName, profession: directoryProfessionals.profession, specialty: directoryProfessionals.specialty, phone: directoryProfessionals.publicPhone, sourceName: directoryProfessionals.sourceName, sourceUrl: directoryProfessionals.sourceUrl, confirmedOn: directoryProfessionals.confirmedOn, facilityName: facilities.name, facilityId: facilities.id, city: facilities.city }).from(directoryProfessionals).innerJoin(facilities, eq(directoryProfessionals.facilityId, facilities.id)).where(professionalSearch).orderBy(asc(directoryProfessionals.fullName), asc(directoryProfessionals.id)).limit(pageSize).offset(offset) : Promise.resolve([]),
    professional ? Promise.resolve([{ total: 0 }]) : db.select({ total: count() }).from(facilities).where(where),
    professional ? db.select({ total: count() }).from(directoryProfessionals).innerJoin(facilities, eq(directoryProfessionals.facilityId, facilities.id)).where(professionalSearch) : Promise.resolve([{ total: 0 }]),
  ]);
  const total = professional ? personCount[0].total : placeCount[0].total;
  return <main className={styles.page}>
    <header className={styles.header}><Link href="/" className={styles.brand}><Image src="/images/btcsante-plus-mark.svg" alt="" width={36} height={36} /><span>BTCsanté<span>+</span></span></Link><nav><Link href="/">Accueil</Link><Link href="/connexion">Se connecter <ArrowRight size={15} /></Link></nav></header>
    <div className={styles.container}>
      <Link href="/" className={styles.back}><ArrowLeft size={15} /> Retour à l’accueil</Link>
      <div className={styles.intro} data-rise><p className={styles.eyebrow}>ANNUAIRE DE SANTÉ · BÉNIN</p><h1>Trouver un lieu de soins.</h1><p>Recherchez une structure, une pharmacie, un laboratoire ou un professionnel référencé.</p></div>
      <div className={styles.disclaimer}><ShieldCheck size={19} /><p><strong>Informations à vérifier avant tout déplacement.</strong> Cet annuaire n’est pas exhaustif. Les données cartographiques sont déclaratives ; la présence d’un lieu ne confirme ni son activité, ni ses horaires, ni la disponibilité d’un professionnel.</p></div>
      <form action="/annuaire" className={styles.search}><Search size={20} /><label className={styles.srOnly} htmlFor="search">Nom, ville ou spécialité</label><input id="search" name="q" defaultValue={query} maxLength={100} placeholder="Nom, ville ou spécialité…" />{type !== "all" && <input type="hidden" name="type" value={type} />}<button type="submit">Rechercher</button></form>
      <nav aria-label="Types de résultats" className={styles.filters}>{filters.map((item) => <Link key={item.id} href={href(item.id, query)} aria-current={type === item.id ? "page" : undefined} className={type === item.id ? styles.active : ""}>{item.label}</Link>)}</nav>
      <div className={styles.resultHeader} data-rise><div><p className={styles.eyebrow}>RÉPERTOIRE PUBLIC</p><h2>{professional ? "Professionnels référencés" : "Établissements référencés"}</h2></div><span>{total} résultat{total === 1 ? "" : "s"}</span></div>
      {professional ? <div className={styles.grid}>{personRows.map((person) => { const source = safeLink(person.sourceUrl); const number = tel(person.phone); return <article className={styles.card} key={person.id} data-rise>
        <span className={styles.tag}>{roles[person.profession] || "Professionnel de santé"}</span><h3>{person.name}</h3><p>{person.specialty || "Spécialité non renseignée"}</p><p><MapPin size={15} /> {person.facilityName || "Établissement sans nom"}{person.city ? ` · ${person.city}` : ""}</p><p><Phone size={15} /> {number ? <a href={`tel:${number}`}>{person.phone}</a> : "Téléphone professionnel non renseigné"}</p><Link href={`/annuaire/${person.facilityId}`} className={styles.detailLink}>Voir l’établissement <ArrowRight size={14} /></Link><p className={styles.source}>Affectation confirmée le {formatDate(person.confirmedOn)} · {person.sourceName}{source && <> · <a href={source} target="_blank" rel="noreferrer">Source <ExternalLink size={12} /></a></>}</p>
      </article>; })}</div> : <div className={styles.grid}>{placeRows.map((place) => { const source = safeLink(place.sourceUrl); const number = tel(place.phone); const geo = place.latitude !== null && place.longitude !== null ? `https://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=17/${place.latitude}/${place.longitude}` : null; return <article className={styles.card} key={place.id} data-rise>
        <span className={styles.tag}>{categories[place.category] || (place.kind === "pharmacy" ? "Pharmacie" : "Structure de santé")}</span><h3>{place.name || "Nom non renseigné"}</h3><p><MapPin size={15} /> {place.address || place.city || place.locality || "Adresse et ville non renseignées"}</p><p><Phone size={15} /> {number ? <a href={`tel:${number}`}>{place.phone}</a> : "Téléphone non renseigné"}</p><p className={styles.caution}>Activité et horaires à confirmer</p><Link href={`/annuaire/${place.id}`} className={styles.detailLink}>Voir la fiche <ArrowRight size={14} /></Link><p className={styles.source}>{place.sourceName} · source datée du {formatDate(place.sourceDate)} · {place.sourceLicense}{source && <> · <a href={source} target="_blank" rel="noreferrer">Source <ExternalLink size={12} /></a></>}{geo && <> · <a href={geo} target="_blank" rel="noreferrer">Carte <ExternalLink size={12} /></a></>}</p>
      </article>; })}</div>}
      {!total && <div className={styles.empty}><strong>{professional && !query ? "Aucun professionnel publié pour le moment." : "Aucun résultat trouvé."}</strong><p>{professional && !query ? "Les professionnels seront ajoutés lorsque leurs informations et leur affectation pourront être publiées et confirmées." : "Essayez un autre nom, une ville ou un autre type de lieu."}</p></div>}
      {total > 0 && offset < total && <div className={styles.pagination}><span>{offset + 1}–{Math.min(offset + pageSize, total)} sur {total}</span><div>{page > 1 && <Link href={href(type, query, page - 1)}>Précédent</Link>}{offset + pageSize < total && <Link href={href(type, query, page + 1)}>Suivant <ArrowRight size={15} /></Link>}</div></div>}
      {offset >= total && total > 0 && <p className={styles.empty}>Cette page ne contient pas de résultat. <Link href={href(type, query)}>Revenir à la première page</Link></p>}
      <footer className={styles.footer}>Sources publiques et informations transmises avec autorisation. Données OpenStreetMap © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">contributeurs OpenStreetMap</a>, licence ODbL. Les professionnels affichés ne sont pas nécessairement réservables sur BTCsanté+.</footer>
    </div>
  </main>;
}
