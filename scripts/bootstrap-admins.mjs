import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required");
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 48) {
  throw new Error("SESSION_SECRET must be at least 48 characters");
}
if (!/^[a-f0-9]{64}$/i.test(process.env.DATA_ENCRYPTION_KEY || "")) {
  throw new Error("DATA_ENCRYPTION_KEY must be 64 hexadecimal characters");
}

let requestedAdmins;
try {
  requestedAdmins = JSON.parse(process.env.ADMIN_ACCOUNTS_JSON || "");
} catch {
  throw new Error("ADMIN_ACCOUNTS_JSON must be valid JSON containing exactly three admins");
}
if (!Array.isArray(requestedAdmins) || requestedAdmins.length !== 3) {
  throw new Error('ADMIN_ACCOUNTS_JSON must contain exactly three objects with "fullName" and "email"');
}

const admins = requestedAdmins.map((entry, index) => {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    throw new Error(`Invalid admin entry at position ${index + 1}`);
  }
  if (Object.keys(entry).some((key) => !["fullName", "email"].includes(key))) {
    throw new Error(`Admin ${index + 1} may contain only "fullName" and "email"; passwords are generated securely`);
  }
  const fullName = typeof entry.fullName === "string" ? entry.fullName.trim() : "";
  const email = typeof entry.email === "string" ? entry.email.trim().toLowerCase() : "";
  if (fullName.length < 2 || fullName.length > 180) {
    throw new Error(`Admin ${index + 1} must have a full name between 2 and 180 characters`);
  }
  if (email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error(`Admin ${index + 1} must have a valid email address`);
  }
  return { fullName, email };
});
if (new Set(admins.map((admin) => admin.email)).size !== 3) {
  throw new Error("The three admin email addresses must be distinct");
}

const supportEmail = (process.env.ADMIN_SUPPORT_EMAIL || admins[0].email).trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
  throw new Error("ADMIN_SUPPORT_EMAIL must be a valid email address");
}

const client = new pg.Client({ connectionString: databaseUrl });
await client.connect();
try {
  await client.query("BEGIN");
  // Serialize concurrent attempts so a second bootstrap cannot pass the empty-database check.
  await client.query("SELECT pg_advisory_xact_lock(74190531, 3)");
  const { rows } = await client.query("SELECT count(*)::int AS count FROM users");
  if (rows[0].count > 0) {
    throw new Error("The database already contains accounts. This one-time bootstrap only runs on an empty users table.");
  }

  const credentials = [];
  for (const admin of admins) {
    const temporaryPassword = `${randomBytes(24).toString("base64url")}!A7`;
    const passwordHash = await hash(temporaryPassword, 12);
    const { rows: inserted } = await client.query(
      `INSERT INTO users (full_name, email, password_hash, role, must_change_password, is_active)
       VALUES ($1, $2, $3, 'admin', true, true) RETURNING id`,
      [admin.fullName, admin.email, passwordHash],
    );
    await client.query(
      `INSERT INTO audit_logs (user_id, action, resource, details)
       VALUES ($1, 'Initialisation', 'Compte administrateur', 'Création initiale par bootstrap sécurisé')`,
      [inserted[0].id],
    );
    credentials.push({ ...admin, temporaryPassword });
  }

  await client.query(
    `INSERT INTO platform_settings (key, value) VALUES
      ('appointment_reminders', 'true'),
      ('blood_donation_alerts', 'true'),
      ('support_email', $1)
     ON CONFLICT (key) DO NOTHING`,
    [supportEmail],
  );
  await client.query(
    `INSERT INTO platform_settings (key, value) VALUES ('registrations_open', 'false')
     ON CONFLICT (key) DO UPDATE SET value = 'false', updated_at = now()`,
  );
  await client.query("COMMIT");

  console.log("Trois comptes administrateurs ont été créés.");
  console.log("Les inscriptions publiques restent fermées jusqu'à leur activation explicite.");
  console.log("Copiez ces mots de passe temporaires dans un canal sûr; ils ne seront plus affichés :\n");
  for (const [index, credential] of credentials.entries()) {
    console.log(`${index + 1}. ${credential.fullName} <${credential.email}>`);
    console.log(`   Mot de passe temporaire : ${credential.temporaryPassword}`);
  }
  console.log("\nChaque personne devra définir son propre mot de passe à la première connexion.");
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  await client.end();
}
