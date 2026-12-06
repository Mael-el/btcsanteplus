import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { careConsents, doctors, hospitalAdmissions, hospitals, users } from "@/db/schema";

/**
 * Permissions d'accès à un dossier médical.
 *
 * Un consentement n'est pas un interrupteur : le patient décide séparément de la
 * consultation, de la modification et de l'accès aux documents. Un médecin peut
 * donc consulter sans pouvoir modifier. Toute fonction qui touche à une donnée de
 * santé doit passer par ici, jamais par une vérification de rôle seule.
 *
 * Une demande en attente (« en attente ») ne donne aucun droit : elle attend la
 * décision du patient. Seul le statut « accordé » ouvre l'accès, et il faut en
 * plus que le consentement soit non révoqué et non expiré.
 */

export type ConsentPermissions = {
  view: boolean;
  modify: boolean;
  viewDocuments: boolean;
  /** Identifiant du consentement qui fonde l'accès, pour pouvoir le révoquer. */
  consentId: number | null;
  /** Motif lisible, utilisé pour expliquer un refus sans révéler le dossier. */
  reason: string;
};

const DENIED = (reason: string): ConsentPermissions => ({ view: false, modify: false, viewDocuments: false, consentId: null, reason });

/** Rattachement vérifié côté serveur ; refus si compte ou établissement incohérent. */
export async function careHospitalId(current: typeof users.$inferSelect): Promise<number | null> {
  if (!["doctor", "hospital", "nurse"].includes(current.role) || !current.hospitalId) return null;
  const [hospital] = await db.select({ active: hospitals.isActive }).from(hospitals).where(eq(hospitals.id, current.hospitalId)).limit(1);
  if (!hospital?.active) return null;
  if (current.role === "nurse" && !current.careAccessVerified) return null;
  if (current.role === "doctor") {
    const [doctor] = await db.select({ hospitalId: doctors.hospitalId, status: doctors.status }).from(doctors).where(eq(doctors.userId, current.id)).limit(1);
    if (!doctor || doctor.status !== "actif" || doctor.hospitalId !== current.hospitalId) return null;
  }
  return current.hospitalId;
}

/** Admission active accompagnée de son accord d'établissement, jamais un simple NPI. */
async function admissionGrant(hospitalId: number, patientId: number) {
  const [result] = await db.select({ grant: careConsents }).from(hospitalAdmissions)
    .innerJoin(careConsents, eq(hospitalAdmissions.consentId, careConsents.id))
    .innerJoin(users, eq(users.id, hospitalAdmissions.patientId))
    .where(and(eq(hospitalAdmissions.hospitalId, hospitalId), eq(hospitalAdmissions.patientId, patientId),
      isNull(hospitalAdmissions.endedAt), eq(users.isActive, true), eq(users.mustChangePassword, false), eq(users.role, "patient"), eq(careConsents.hospitalId, hospitalId), eq(careConsents.patientId, patientId),
      isNull(careConsents.doctorId), eq(careConsents.status, "accordé"), eq(careConsents.canView, true),
      isNull(careConsents.revokedAt), gt(careConsents.expiresAt, new Date()))).limit(1);
  return result?.grant ?? null;
}

/**
 * Permissions effectives du compte courant sur le dossier d'un patient.
 *
 * - patient : pleins droits sur son propre dossier ;
 * - médecin : admission autorisée obligatoire, et droits supplémentaires possibles via un accord nominatif valide ;
 * - établissement : droits accordés à l'établissement de rattachement ;
 * - administration : aucune donnée clinique (cadre légal : elle ne soigne pas).
 */
export async function consentPermissions(
  current: typeof users.$inferSelect,
  patientId: number,
): Promise<ConsentPermissions> {
  if (current.role === "patient") {
    return current.id === patientId
      ? { view: true, modify: true, viewDocuments: true, consentId: null, reason: "Votre propre dossier." }
      : DENIED("Un patient n'accède qu'à son propre dossier.");
  }

  if (current.role === "admin") {
    // L'administration peut vérifier l'existence d'une identité et l'état des
    // autorisations, jamais lire une donnée clinique.
    return DENIED("L'administration ne consulte pas les données médicales.");
  }

  if (current.role === "doctor") {
    const hospitalId = await careHospitalId(current);
    if (!hospitalId) return DENIED("Rattachement professionnel indisponible.");
    const admission = await admissionGrant(hospitalId, patientId);
    if (!admission) return DENIED("Aucune prise en charge autorisée et active dans votre établissement.");
    const [doctor] = await db.select({ id: doctors.id, status: doctors.status }).from(doctors)
      .where(eq(doctors.userId, current.id)).limit(1);
    if (!doctor) return DENIED("Aucun profil de médecin n'est associé à ce compte.");
    if (doctor.status !== "actif") return DENIED("Votre compte médecin n'est pas actif.");

    const [grant] = await db.select().from(careConsents).where(and(
      eq(careConsents.patientId, patientId),
      eq(careConsents.doctorId, doctor.id),
      eq(careConsents.hospitalId, hospitalId),
      eq(careConsents.status, "accordé"),
      isNull(careConsents.revokedAt),
      gt(careConsents.expiresAt, new Date()),
    )).limit(1);

    // Les deux accords sont distincts et peuvent être retirés séparément.
    const validIndividual = grant?.canView ? grant : null;
    const modify = Boolean(validIndividual?.canModify || admission.canModify);
    return {
      view: true,
      modify,
      viewDocuments: Boolean(validIndividual?.canViewDocuments || admission.canViewDocuments),
      consentId: validIndividual?.id ?? admission.id,
      reason: modify ? "Consultation et modification autorisées." : "Consultation seule : la modification n'est pas autorisée.",
    };
  }

  if (current.role === "nurse") {
    const hospitalId = await careHospitalId(current);
    if (!hospitalId) return DENIED("Aucun établissement actif ne vous est rattaché.");
    const grant = await admissionGrant(hospitalId, patientId);
    if (!grant) return DENIED("Aucune prise en charge et autorisation actives dans votre établissement.");
    return { view: true, modify: false, viewDocuments: grant.canViewDocuments, consentId: grant.id, reason: "Consultation infirmière autorisée pour la prise en charge." };
  }

  if (current.role === "hospital") {
    const hospitalId = await careHospitalId(current);
    if (!hospitalId) return DENIED("Établissement rattaché indisponible.");
    const grant = await admissionGrant(hospitalId, patientId);
    if (!grant) return DENIED("Aucune prise en charge autorisée et active dans cet établissement.");
    return {
      view: true,
      modify: grant.canModify,
      viewDocuments: grant.canViewDocuments,
      consentId: grant.id,
      reason: grant.canModify ? "Consultation et modification autorisées." : "Consultation seule : la modification n'est pas autorisée.",
    };
  }

  return DENIED("Rôle non autorisé.");
}

/** Compatibilité : l'ancien code n'a besoin que de la consultation. */
export async function hasCareConsent(current: typeof users.$inferSelect, patientId: number) {
  return (await consentPermissions(current, patientId)).view;
}

/** Exige la consultation, sinon lève une réponse 403 prête à renvoyer. */
export async function requireView(current: typeof users.$inferSelect, patientId: number) {
  const permissions = await consentPermissions(current, patientId);
  return permissions.view ? null : permissions;
}

/** Exige la modification, sinon renvoie les permissions pour expliquer le refus. */
export async function requireModify(current: typeof users.$inferSelect, patientId: number) {
  const permissions = await consentPermissions(current, patientId);
  return permissions.modify ? null : permissions;
}
