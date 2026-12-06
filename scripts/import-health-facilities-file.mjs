import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

/**
 * Import du répertoire sanitaire OpenStreetMap du Bénin.
 *
 * Source : export HOT/HDX « hotosm_ben_health_facilities_points_geojson », copie versionnée le
 * 2025-02-04 (date de relevé exacte inconnue), publié sous licence ODbL-1.0 par les contributeurs OpenStreetMap.
 * Ce script importe uniquement la copie locale vérifiée de ce relevé historique.
 * Pour une version plus récente, utiliser l'autre script après vérification.
 *
 * Limites assumées et reflétées en base :
 * - les propriétés de l'export ne contiennent ni téléphone, ni horaires, ni adresse :
 *   ces champs restent NULL plutôt que remplis par approximation ;
 * - « addr:city » peut manquer ; aucune ville n’est estimée à partir des coordonnées ;
 * - une donnée OSM ne prouve ni l'activité, ni les horaires, ni les services d'un lieu.
 *
 * L'import est répétable : la clé `source_id` (ex. node/12247822828) sert d'upsert.
 */

const SOURCE_NAME = "OpenStreetMap";
const SOURCE_LICENSE = "ODbL-1.0";
const SNAPSHOT_DATE = "2025-02-04";

const DATABASE_URL = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
if (!DATABASE_URL) throw new Error("DATABASE_URL or MIGRATION_DATABASE_URL is required");

function bounded(value, length) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, length) : null;
}

/** Catégorie lisible déduite d'amenity/healthcare, sans invention. */
function categoryOf(properties) {
  const value = properties.amenity || properties.healthcare || "healthcare";
  return bounded(String(value), 60);
}

function loadDataset() {
  const localPath = process.argv.find((arg) => arg.startsWith("--file="))?.slice("--file=".length);
  if (!localPath) throw new Error("Indiquer --file=data/benin-health-osm-2025.geojson ; pour un relevé récent utiliser db:import:health-facilities.");
  const bytes = readFileSync(localPath);
  if (createHash("sha256").update(bytes).digest("hex") !== "2cb2675e5a774a5c9d7914e5025d8f6dc228a2a770239257c35faf413070a41b") throw new Error("Ce script est réservé à l'extrait vérifié versionné le 4 février 2025 ; le fichier ne correspond pas.");
  const dataset = JSON.parse(bytes.toString("utf8"));
  if (!Array.isArray(dataset.features)) throw new Error("Collection GeoJSON invalide.");
  return dataset;
}

const dataset = await loadDataset();
const retrievedAt = new Date();
const rows = [];
let skipped = 0;
let withoutCity = 0;

for (const feature of dataset.features) {
  const properties = feature?.properties || {};
  const coordinates = feature?.geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) { skipped += 1; continue; }
  const [longitude, latitude] = coordinates;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) { skipped += 1; continue; }

  // Identifiant OSM : l'export HOT fournit « node/123 » ; l'export ponctuel fournit osm_id + osm_type.
  const osmId = typeof properties.id === "string"
    ? properties.id
    : properties.osm_id
      ? `${String(properties.osm_type || "node").replace(/s$/, "")}/${properties.osm_id}`
      : null;
  if (!osmId || !/^(node|way|relation)\/\d+$/.test(osmId)) { skipped += 1; continue; }

  const isPharmacy = properties.amenity === "pharmacy" || properties.healthcare === "pharmacy";
  const rawCity = bounded(properties.addr_city || properties["addr:city"] || properties.addr_city_en, 100);
  // Un point proche d’une ville ne prouve pas son rattachement administratif.
  const city = rawCity;
  if (!city) withoutCity += 1;

  rows.push([
    osmId,
    bounded(properties.name || properties["name:fr"] || properties["name:en"], 180),
    isPharmacy ? "pharmacy" : "facility",
    categoryOf(properties),
    city,
    rawCity,                                                     // localité d'origine, conservée telle quelle
    bounded(properties.addr_full || properties["addr:full"], 1000),
    bounded(properties.phone, 40),
    bounded(properties.opening_hours, 180),
    latitude,
    longitude,
    SOURCE_NAME,
    `https://www.openstreetmap.org/${osmId}`,
    SOURCE_LICENSE,
    SNAPSHOT_DATE,
    retrievedAt,
    JSON.stringify(properties),
  ]);
}

const target = new URL(DATABASE_URL);
const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(target.hostname);
if (!local && !["require", "verify-full"].includes(target.searchParams.get("sslmode")) && process.env.PG_SSL !== "true") throw new Error("Une base distante doit imposer TLS (sslmode=verify-full).");
const client = new pg.Client({ connectionString: DATABASE_URL, ssl: local ? undefined : { rejectUnauthorized: true, ...(process.env.PG_SSL_CA ? { ca: process.env.PG_SSL_CA } : {}) } });
await client.connect();
let started = false;
try {
  await client.query("BEGIN");
  started = true;

  const columns = [
    "source_id", "name", "kind", "category", "city", "locality", "address", "phone",
    "opening_hours", "latitude", "longitude", "source_name", "source_url", "source_license",
    "source_snapshot_date", "source_retrieved_at", "source_properties",
  ];
  const updates = columns.slice(1).map((column) => `${column} = EXCLUDED.${column}`).join(", ");

  for (let start = 0; start < rows.length; start += 250) {
    const batch = rows.slice(start, start + 250);
    const values = [];
    const placeholders = batch.map((row) => {
      const current = row.map((value) => { values.push(value); return `$${values.length}`; });
      current[current.length - 1] += "::jsonb";
      return `(${current.join(", ")})`;
    });
    await client.query(
      `INSERT INTO health_facility_listings (${columns.join(", ")}) VALUES ${placeholders.join(", ")}
       ON CONFLICT (source_id) DO UPDATE SET ${updates}, updated_at = now()`,
      values,
    );
  }

  await client.query("COMMIT");
  started = false;

  const counts = rows.reduce((result, row) => { result[row[2]] += 1; return result; }, { facility: 0, pharmacy: 0 });
  console.log(`Importés : ${rows.length} lieux de santé (${counts.facility} établissements, ${counts.pharmacy} pharmacies).`);
  console.log(`Ignorés faute d'identifiant ou de coordonnées valides : ${skipped}.`);
  console.log(`Sans ville identifiée (localité inconnue) : ${withoutCity}.`);
  console.log(`Source : ${SOURCE_NAME} · copie versionnée le ${SNAPSHOT_DATE} (date de relevé exacte inconnue) · licence ${SOURCE_LICENSE}.`);
  if (process.argv.some((arg) => arg.startsWith("--file="))) console.log("Import effectué depuis un fichier local (copie du jeu de données HOT/HDX).");
} catch (error) {
  if (started) await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
