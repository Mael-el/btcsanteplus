import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, medicalDocuments } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { decryptValue } from "@/lib/crypto";
import { careHospitalId, consentPermissions } from "@/lib/consents";
import { sameOrigin } from "@/lib/security";
import { hasActiveSubscription } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const current = await getSessionUser();
  if (!current) return Response.json({ error: "Connexion requise." }, { status: 401 });
  if (!["patient", "doctor", "hospital", "admin", "nurse"].includes(current.role)) return Response.json({ error: "Accès non autorisé pour ce compte." }, { status: 403 });
  if (current.role === "nurse" && !(await careHospitalId(current))) return Response.json({ error: "Accès non autorisé pour ce compte." }, { status: 403 });
  if (["doctor", "hospital"].includes(current.role) && !(await hasActiveSubscription(current.id))) return Response.json({ error: "Un abonnement professionnel actif est requis.", code: "SUBSCRIPTION_REQUIRED" }, { status: 402 });
  const { id } = await context.params;
  if (!Number.isInteger(Number(id)) || Number(id) < 1) return Response.json({ error: "Document invalide." }, { status: 400 });
  const [document] = await db.select().from(medicalDocuments).where(eq(medicalDocuments.id, Number(id))).limit(1);
  if (!document) return Response.json({ error: "Document inaccessible." }, { status: 403 });
  const permissions = await consentPermissions(current, document.patientId);
  if (!permissions.view || !permissions.viewDocuments) return Response.json({ error: "Autorisation nécessaire pour consulter ce document." }, { status: 403 });
  if (current.role !== "patient") {
    const hospitalId = await careHospitalId(current);
    if (!hospitalId || document.hospitalId !== hospitalId) return Response.json({ error: "Document inaccessible." }, { status: 403 });
  }
  const inline = new URL(request.url).searchParams.get("inline") === "1"
    && ["application/pdf", "image/png", "image/jpeg"].includes(document.mimeType);
  await db.insert(auditLogs).values({
    userId: current.id,
    action: inline ? "Aperçu de document" : "Téléchargement de document",
    resource: `Document #${document.id}`,
    details: "Accès autorisé",
  });
  const bytes = Buffer.from(decryptValue(document.data), "base64");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": document.mimeType,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${document.fileName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return Response.json({ error: "Origine non autorisée." }, { status: 403 });
  const current = await getSessionUser();
  if (!current || current.role !== "patient") {
    return Response.json({ error: "Seul le patient peut supprimer ses documents personnels." }, { status: 403 });
  }
  const { id } = await context.params;
  const documentId = Number(id);
  if (!Number.isInteger(documentId) || documentId < 1) {
    return Response.json({ error: "Document invalide." }, { status: 400 });
  }
  const [deleted] = await db.delete(medicalDocuments)
    .where(and(
      eq(medicalDocuments.id, documentId),
      eq(medicalDocuments.patientId, current.id),
      isNull(medicalDocuments.doctorId),
      isNull(medicalDocuments.hospitalId),
    ))
    .returning({ id: medicalDocuments.id, title: medicalDocuments.title });
  if (!deleted) {
    return Response.json({ error: "Seuls les documents que vous avez vous-même importés peuvent être supprimés." }, { status: 403 });
  }
  await db.insert(auditLogs).values({
    userId: current.id,
    action: "Suppression de document personnel",
    resource: `Document #${deleted.id}`,
    details: deleted.title.slice(0, 120),
  });
  return Response.json({ message: "Document personnel supprimé." });
}
