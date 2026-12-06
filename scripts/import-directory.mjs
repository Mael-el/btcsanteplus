/** Import contrôlé : par défaut validation seule, --apply pour écrire. Aucun compte créé. */
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { config } from 'dotenv';
config({ path: '.env.local', quiet: true });
config({ path: '.env', quiet: true });
const file = process.argv.find((a) => a.startsWith('--file='))?.slice(7);
if (!file) throw new Error('Utilisation : node scripts/import-directory.mjs --file=chemin.json [--apply]');
const input = JSON.parse(readFileSync(file, 'utf8'));
if (!input || !Array.isArray(input.facilities) || !Array.isArray(input.professionals)) throw new Error('Le fichier doit contenir deux tableaux : facilities et professionals.');
if (input.facilities.length + input.professionals.length > 10000) throw new Error('Lot limité à 10 000 lignes.');
function text(value, max, field, required = false) {
  if (value == null || value === '') { if (required) throw new Error(`${field} est requis`); return null; }
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max || /[\x00-\x1f]/.test(value)) throw new Error(`${field} invalide`);
  return value.trim();
}
function id(value, field, max = 120) {
  const result = text(value, max, field, true);
  if (!/^[a-zA-Z0-9._:/-]+$/.test(result)) throw new Error(`${field} invalide`);
  return result;
}
function url(value) {
  const result = text(value, 2000, 'sourceUrl', true);
  let parsed;
  try { parsed = new URL(result); } catch { throw new Error('sourceUrl invalide'); }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error('sourceUrl doit être une URL HTTPS sans identifiants');
  return result;
}
function date(value, field) {
  const result = text(value, 10, field, true);
  const parsed = new Date(`${result}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0,10) !== result || result > new Date().toISOString().slice(0,10)) throw new Error(`${field} doit être une date réelle, non future`);
  return result;
}
function phone(value) {
  const result = text(value, 40, 'téléphone public');
  if (result && !/^\+?[\d ()-]{8,40}$/.test(result)) throw new Error('Téléphone public invalide');
  return result;
}
const sourceIds = new Set();
const facilities = input.facilities.map((row) => {
  const sourceId = id(row.sourceId, 'sourceId', 100);
  if (!sourceId.startsWith('custom:')) throw new Error('Les sources fournies doivent utiliser le préfixe custom: pour ne pas écraser OpenStreetMap');
  if (sourceIds.has(sourceId)) throw new Error(`sourceId dupliqué : ${sourceId}`); sourceIds.add(sourceId);
  if (!['facility','pharmacy'].includes(row.kind)) throw new Error('kind doit être facility ou pharmacy');
  const category = text(row.category, 60, 'category', true);
  if (!/^[a-z_]+$/.test(category)) throw new Error('category doit être une clé minuscule (hospital, clinic, laboratory, pharmacy…)');
  const lat = row.latitude ?? null, lon = row.longitude ?? null;
  if ((lat === null) !== (lon === null) || (lat !== null && (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon) || lat < 6 || lat > 13 || lon < 0 || lon > 4))) throw new Error('Coordonnées invalides : indiquez les deux coordonnées au Bénin ou aucune');
  if (row.publicationAuthorized !== true) throw new Error('La publication de chaque établissement doit être autorisée');
  return [sourceId, text(row.name,180,'name',true), row.kind, category, text(row.city,100,'city'), text(row.locality,100,'locality'), text(row.address,1000,'address'), phone(row.publicPhone), text(row.openingHours,180,'openingHours'), lat, lon, text(row.sourceName,100,'sourceName',true), url(row.sourceUrl), text(row.sourceLicense,100,'sourceLicense',true), date(row.sourceDate,'sourceDate')];
});
const professionalIds = new Set();
const professionals = input.professionals.map((row) => {
  const sourceId = id(row.sourceId, 'sourceId professionnel');
  if (!sourceId.startsWith('custom:') || professionalIds.has(sourceId)) throw new Error(`sourceId professionnel invalide ou dupliqué : ${sourceId}`); professionalIds.add(sourceId);
  if (row.publicationAuthorized !== true || row.affiliationConfirmed !== true) throw new Error('Publication et affectation de chaque professionnel doivent être confirmées');
  if (!['doctor','nurse','pharmacist','midwife','laboratory'].includes(row.profession)) throw new Error('Profession non reconnue');
  return [sourceId, id(row.facilitySourceId, 'facilitySourceId', 100), text(row.fullName,180,'fullName',true), row.profession, text(row.specialty,120,'specialty'), phone(row.publicPhone), text(row.sourceName,100,'sourceName',true), url(row.sourceUrl), date(row.confirmedOn,'confirmedOn')];
});
console.log(`Validation du fichier : ${facilities.length} structures, ${professionals.length} professionnels.`);
if (!process.argv.includes('--apply')) { console.log('Aucune écriture : ajouter --apply après vérification des sources et des droits de publication.'); process.exit(0); }
if (process.env.ALLOW_DIRECTORY_IMPORT !== 'yes') throw new Error('Définir ALLOW_DIRECTORY_IMPORT=yes pour autoriser explicitement cet import.');
const connectionString = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error('MIGRATION_DATABASE_URL ou DATABASE_URL requis');
const target = new URL(connectionString);
const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(target.hostname);
if (!local && !['require', 'verify-full'].includes(target.searchParams.get('sslmode')) && process.env.PG_SSL !== 'true') throw new Error('Une base distante doit imposer TLS (sslmode=verify-full).');
const client = new pg.Client({ connectionString, ssl: local ? undefined : { rejectUnauthorized: true, ...(process.env.PG_SSL_CA ? { ca: process.env.PG_SSL_CA } : {}) } }); await client.connect();
try {
  await client.query('BEGIN');
  for (const row of facilities) await client.query(`INSERT INTO health_facility_listings (source_id,name,kind,category,city,locality,address,phone,opening_hours,latitude,longitude,source_name,source_url,source_license,source_snapshot_date,source_retrieved_at,source_properties) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,now(),'{}'::jsonb) ON CONFLICT (source_id) DO UPDATE SET name=EXCLUDED.name,kind=EXCLUDED.kind,category=EXCLUDED.category,city=EXCLUDED.city,locality=EXCLUDED.locality,address=EXCLUDED.address,phone=EXCLUDED.phone,opening_hours=EXCLUDED.opening_hours,latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,source_name=EXCLUDED.source_name,source_url=EXCLUDED.source_url,source_license=EXCLUDED.source_license,source_snapshot_date=EXCLUDED.source_snapshot_date,source_retrieved_at=now(),updated_at=now()`, row);
  for (const row of professionals) {
    const facility = await client.query('SELECT id FROM health_facility_listings WHERE source_id=$1',[row[1]]);
    if (facility.rowCount !== 1) throw new Error(`Structure introuvable pour ${row[0]} : ${row[1]}`);
    await client.query(`INSERT INTO directory_professionals (source_id,facility_id,full_name,profession,specialty,public_phone,source_name,source_url,confirmed_on) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (source_id) DO UPDATE SET facility_id=EXCLUDED.facility_id,full_name=EXCLUDED.full_name,profession=EXCLUDED.profession,specialty=EXCLUDED.specialty,public_phone=EXCLUDED.public_phone,source_name=EXCLUDED.source_name,source_url=EXCLUDED.source_url,confirmed_on=EXCLUDED.confirmed_on,updated_at=now()`, [row[0],facility.rows[0].id,...row.slice(2)]);
  }
  await client.query('COMMIT'); console.log('Import effectué. Aucun compte ni droit médical créé.');
} catch (error) { await client.query('ROLLBACK'); throw error; } finally { await client.end(); }
