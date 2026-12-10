import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { appointments, auditLogs, medicalDocuments, medicalRecords, prescriptions, users } from "@/db/schema";
import { getSessionUser, publicUser } from "@/lib/auth";
import { careHospitalId, consentPermissions } from "@/lib/consents";
import { hasActiveSubscription } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const current = await getSessionUser();
  if (!current) return Response.json({ error: "Connexion requise." }, { status: 401 });
  if (!["patient", "doctor", "hospital", "admin", "nurse"].includes(current.role)) return Response.json({ error: "Accès non autorisé pour ce compte." }, { status: 403 });
  if (current.role === "nurse" && !(await careHospitalId(current))) return Response.json({ error: "Accès non autorisé pour ce compte." }, { status: 403 });
  if (["doctor", "hospital"].includes(current.role) && !(await hasActiveSubscription(current.id))) return Response.json({ error: "Un abonnement professionnel actif est requis.", code: "SUBSCRIPTION_REQUIRED" }, { status: 402 });
  const { id } = await context.params;
  const patientId = Number(id);
  if (!Number.isInteger(patientId) || patientId < 1) return Response.json({ error: "Patient invalide." }, { status: 400 });
  const permissions = await consentPermissions(current, patientId);
  if (!permissions.view) {
    if (current.role !== "patient") {
      await db.insert(auditLogs).values({ userId: current.id, action: "Accès refusé au dossier", resource: `Patient #${patientId}`, details: permissions.reason.slice(0, 160) });
    }
    return Response.json({ error: `Accès refusé : ${permissions.reason}` }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const [patient] = await db.select().from(users).where(and(eq(users.id, patientId), eq(users.role, "patient"))).limit(1);
  if (!patient) return Response.json({ error: "Patient introuvable." }, { status: 404 });
  const hospitalId = current.role === "patient" ? null : await careHospitalId(current);
  if (current.role !== "patient" && !hospitalId) return Response.json({ error: "Établissement indisponible." }, { status: 403 });
  const [records, scripts, patientAppointments, documents] = await Promise.all([
    db.select().from(medicalRecords).where(and(eq(medicalRecords.patientId, patientId), hospitalId ? eq(medicalRecords.hospitalId, hospitalId) : undefined)),
    db.select().from(prescriptions).where(and(eq(prescriptions.patientId, patientId), hospitalId ? eq(prescriptions.hospitalId, hospitalId) : undefined)),
    db.select().from(appointments).where(and(eq(appointments.patientId, patientId), hospitalId ? eq(appointments.hospitalId, hospitalId) : undefined)),
    permissions.viewDocuments
      ? db.select({ id: medicalDocuments.id, patientId: medicalDocuments.patientId, title: medicalDocuments.title, category: medicalDocuments.category, fileName: medicalDocuments.fileName, mimeType: medicalDocuments.mimeType, createdAt: medicalDocuments.createdAt }).from(medicalDocuments).where(and(eq(medicalDocuments.patientId, patientId), hospitalId ? eq(medicalDocuments.hospitalId, hospitalId) : undefined))
      : Promise.resolve([]),
  ]);
  if (current.role !== "patient") {
    await db.insert(auditLogs).values({
      userId: current.id,
      action: "Consultation du dossier",
      resource: `Patient ${patient.npi || patient.id}`,
      details: `${permissions.reason}${permissions.viewDocuments ? "" : " · documents non autorisés"}`.slice(0, 200),
    });
  }
  return Response.json({
    patient: publicUser(patient), records, prescriptions: scripts, appointments: patientAppointments, documents,
    permissions: { canView: permissions.view, canModify: permissions.modify, canViewDocuments: permissions.viewDocuments },
  }, { headers: { "Cache-Control": "private, no-store" } });
}
