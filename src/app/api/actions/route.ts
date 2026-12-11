import { after } from "next/server";
import { randomBytes, randomInt } from "node:crypto";
import { hash } from "bcryptjs";
import { and, desc, eq, gt, isNull, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { accessRequests, appointments, auditLogs, bloodDonations, bloodStocks, careConsents, doctors, hospitalAdmissions, hospitalServices, hospitals, medicalDocuments, medicalRecords, notifications, passwordResets, payments, platformSettings, professionalTrials, prescriptions, privacyRequests, purchaseOrders, sessions, stockItems, subscriptionPayments, users, type Medication } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { hasCareConsent, requireModify, sameOrigin, withinRateLimit } from "@/lib/security";
import { careHospitalId } from "@/lib/consents";
import { checkInteractions } from "@/lib/clinical";
import { issueResetCode } from "@/lib/password-reset";
import { sendAccountInvitation, sendSecurityAlert } from "@/lib/mailer";
import { hasActiveSubscription } from "@/lib/subscriptions";
import { createNotifications, sendPublicPush, sendUserPush } from "@/lib/push";
import { isLimitedProfessional } from "@/lib/professional-roles";

export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => Response.json({ error }, { status });
const asNumber = (value: unknown) => Number(value);
const asText = (value: unknown) => String(value ?? "").trim();
const temporaryPassword = () => `${randomBytes(12).toString("base64url")}!A7`;

async function writeAudit(userId: number, action: string, resource: string, details?: string) {
  await db.insert(auditLogs).values({ userId, action, resource, details });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Origine non autorisée.", 403);
  try {
    const user = await getSessionUser();
    if (!user) return fail("Connectez-vous pour continuer.", 401);
    if (!(await withinRateLimit(request, "actions", 120, 60, String(user.id)))) return fail("Trop de requêtes. Réessayez dans une minute.", 429);
    const body = await request.json() as Record<string, unknown>;
    const action = asText(body.action);
    const role = user.role;
    if ((isLimitedProfessional(role) || role === "secretary") && !["markNotification", "markAllNotifications", ...(["secretary", "nurse"].includes(role) ? ["findAdmissionPatient", "admitPatient", "endAdmission"] : []), ...(role === "secretary" ? ["secretaryCancel", "secretaryReschedule"] : [])].includes(action)) return fail("Ce compte ne dispose pas de cet accès.", 403);
    if (["doctor", "hospital"].includes(role) && action !== "submitSubscriptionPayment" && !(await hasActiveSubscription(user.id))) {
      return fail("Un abonnement professionnel actif est requis pour cette action.", 402);
    }

    if (["findAdmissionPatient", "admitPatient", "endAdmission"].includes(action)) {
      if (!["secretary", "nurse"].includes(role) || !user.hospitalId || (role === "nurse" && !user.careAccessVerified)) return fail("Accès réservé au personnel d'accueil vérifié et rattaché à un établissement.", 403);
      const [hospital] = await db.select({ id: hospitals.id, name: hospitals.name, isActive: hospitals.isActive }).from(hospitals).where(eq(hospitals.id, user.hospitalId)).limit(1);
      if (!hospital?.isActive) return fail("Établissement indisponible.", 403);
      if (!(await withinRateLimit(request, "admission", 30, 3600, String(user.id), "identity"))) return fail("Trop de demandes. Réessayez plus tard.", 429);
      if (action === "findAdmissionPatient") {
        const npi = asText(body.npi).toUpperCase();
        if (!/^SP-[A-Z0-9-]{4,36}$/.test(npi)) return fail("Saisissez le NPI complet du patient.");
        const [patient] = await db.select({ id: users.id, name: users.fullName, npi: users.npi }).from(users).where(and(eq(users.npi, npi), eq(users.role, "patient"), eq(users.isActive, true), eq(users.mustChangePassword, false))).limit(1);
        await writeAudit(user.id, "Recherche de patient à l'accueil", "Identité patient", patient ? "Correspondance trouvée" : "Aucune correspondance");
        return Response.json({ patient: patient ?? null, message: patient ? "Vérifiez l'identité du patient en personne." : "Aucun compte patient actif trouvé." }, { headers: { "Cache-Control": "no-store" } });
      }
      if (action === "admitPatient") {
        const patientId = asNumber(body.patientId), npi = asText(body.npi).toUpperCase();
        if (!Number.isInteger(patientId) || patientId < 1 || !/^SP-[A-Z0-9-]{4,36}$/.test(npi) || body.identityVerified !== true || body.patientAgreed !== true) return fail("Vérifiez l'identité et recueillez l'accord explicite du patient présent.");
        const now = new Date();
        const result = await db.transaction(async (tx) => {
          const [patient] = await tx.select({ id: users.id, npi: users.npi }).from(users).where(and(eq(users.id, patientId), eq(users.npi, npi), eq(users.role, "patient"), eq(users.isActive, true), eq(users.mustChangePassword, false))).for("update").limit(1);
          if (!patient) return { error: "Patient introuvable ou inactif.", status: 404 } as const;
          const [open] = await tx.select({ admission: hospitalAdmissions, grant: careConsents }).from(hospitalAdmissions).innerJoin(careConsents, eq(careConsents.id, hospitalAdmissions.consentId)).where(and(eq(hospitalAdmissions.patientId, patientId), eq(hospitalAdmissions.hospitalId, hospital.id), isNull(hospitalAdmissions.endedAt))).limit(1);
          if (open && open.grant.status === "accordé" && !open.grant.revokedAt && open.grant.expiresAt > now) return { error: "Une prise en charge active existe déjà dans cet établissement.", status: 409 } as const;
          if (open) await tx.update(hospitalAdmissions).set({ endedAt: now }).where(eq(hospitalAdmissions.id, open.admission.id));
          const [grant] = await tx.insert(careConsents).values({ patientId, doctorId: null, hospitalId: hospital.id, purpose: "Prise en charge dans l'établissement", source: "accord-assisté", status: "accordé", canView: true, canModify: false, canViewDocuments: true, decidedAt: now, expiresAt: new Date(now.getTime() + 30 * 86400000) }).returning({ id: careConsents.id });
          await tx.insert(hospitalAdmissions).values({ patientId, hospitalId: hospital.id, consentId: grant.id, registeredBy: user.id });
          await tx.insert(notifications).values({ userId: patientId, title: "Accord de prise en charge enregistré", message: `Un accord de consultation pour ${hospital.name} a été enregistré à l'accueil. Vous pouvez le consulter et le révoquer dans Confidentialité & accès.`, category: "securite" });
          await tx.insert(auditLogs).values({ userId: user.id, action: "Prise en charge avec accord assisté", resource: `Patient ${patient.npi}`, details: `Établissement #${hospital.id} · identité vérifiée et accord explicite attestés · consultation et documents · 30 jours` });
          return { patientId } as const;
        });
        if ("error" in result && result.error) return fail(result.error, result.status);
        after(() => sendUserPush([result.patientId]));
        return Response.json({ message: "Prise en charge enregistrée. L'accord de consultation expire dans 30 jours et peut être révoqué par le patient." });
      }
      const id = asNumber(body.id);
      if (!Number.isInteger(id) || id < 1) return fail("Prise en charge invalide.");
      const ended = await db.transaction(async (tx) => {
        const [entry] = await tx.select().from(hospitalAdmissions).where(and(eq(hospitalAdmissions.id, id), eq(hospitalAdmissions.hospitalId, hospital.id), isNull(hospitalAdmissions.endedAt))).for("update").limit(1);
        if (!entry) return null;
        const now = new Date();
        await tx.update(hospitalAdmissions).set({ endedAt: now }).where(eq(hospitalAdmissions.id, id));
        await tx.update(careConsents).set({ revokedAt: now }).where(and(eq(careConsents.id, entry.consentId), eq(careConsents.patientId, entry.patientId), eq(careConsents.hospitalId, hospital.id), isNull(careConsents.revokedAt)));
        await tx.insert(notifications).values({ userId: entry.patientId, title: "Prise en charge clôturée", message: `La prise en charge enregistrée par ${hospital.name} est clôturée.`, category: "securite" });
        await tx.insert(auditLogs).values({ userId: user.id, action: "Prise en charge clôturée", resource: `Prise en charge #${id}`, details: `Établissement #${hospital.id}` });
        return entry.patientId;
      });
      if (!ended) return fail("Prise en charge introuvable ou déjà clôturée.", 404);
      after(() => sendUserPush([ended]));
      return Response.json({ message: "Prise en charge clôturée et autorisation associée révoquée." });
    }

    if (action === "patientAuthorizeHospital") {
      if (role !== "patient") return fail("Accès réservé au patient.", 403);
      const hospitalId = asNumber(body.hospitalId);
      if (!Number.isInteger(hospitalId) || hospitalId < 1 || body.agreed !== true) return fail("Choisissez un établissement et confirmez explicitement votre accord.");
      const now = new Date();
      const result = await db.transaction(async (tx) => {
        const [patient] = await tx.select({ id: users.id }).from(users).where(and(eq(users.id, user.id), eq(users.role, "patient"), eq(users.isActive, true), eq(users.mustChangePassword, false))).for("update").limit(1);
        if (!patient) return { error: "Compte patient inactif.", status: 403 } as const;
        const [hospital] = await tx.select({ id: hospitals.id, name: hospitals.name }).from(hospitals).where(and(eq(hospitals.id, hospitalId), eq(hospitals.isActive, true))).limit(1);
        if (!hospital) return { error: "Établissement invalide ou inactif.", status: 404 } as const;
        const [open] = await tx.select({ admission: hospitalAdmissions, grant: careConsents }).from(hospitalAdmissions).innerJoin(careConsents, eq(careConsents.id, hospitalAdmissions.consentId)).where(and(eq(hospitalAdmissions.patientId, patient.id), eq(hospitalAdmissions.hospitalId, hospital.id), isNull(hospitalAdmissions.endedAt))).limit(1);
        if (open && open.grant.status === "accordé" && !open.grant.revokedAt && open.grant.expiresAt > now) return { error: "Une prise en charge autorisée existe déjà pour cet établissement.", status: 409 } as const;
        if (open) await tx.update(hospitalAdmissions).set({ endedAt: now }).where(eq(hospitalAdmissions.id, open.admission.id));
        const [grant] = await tx.insert(careConsents).values({ patientId: patient.id, doctorId: null, hospitalId: hospital.id, purpose: "Prise en charge dans l'établissement", source: "patient-direct", status: "accordé", canView: true, canModify: false, canViewDocuments: body.canViewDocuments === true, decidedAt: now, expiresAt: new Date(now.getTime() + 30 * 86400000) }).returning({ id: careConsents.id });
        await tx.insert(hospitalAdmissions).values({ patientId: patient.id, hospitalId: hospital.id, consentId: grant.id, registeredBy: patient.id });
        await tx.insert(auditLogs).values({ userId: patient.id, action: "Prise en charge autorisée par le patient", resource: `Établissement #${hospital.id}`, details: `Consultation · documents ${body.canViewDocuments === true ? "autorisés" : "non autorisés"} · 30 jours` });
        return { name: hospital.name } as const;
      });
      if ("error" in result && result.error) return fail(result.error, result.status);
      return Response.json({ message: `Accord enregistré pour ${result.name}, révocable à tout moment et valable 30 jours.` });
    }

    if (action === "secretaryCancel" || action === "secretaryReschedule") {
      if (role !== "secretary" || !user.hospitalId) return fail("Accès réservé au secrétariat rattaché à un établissement.", 403);
      const [activeHospital] = await db.select({ isActive: hospitals.isActive }).from(hospitals).where(eq(hospitals.id, user.hospitalId)).limit(1);
      if (!activeHospital?.isActive) return fail("Établissement rattaché indisponible.", 403);
      const id = asNumber(body.id);
      const scheduledAt = action === "secretaryReschedule" ? new Date(asText(body.scheduledAt)) : null;
      if (!Number.isInteger(id) || id < 1 || (scheduledAt && (!Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now() || scheduledAt.getTime() > Date.now() + 365 * 86400000))) return fail("Rendez-vous ou date invalide.");
      const outcome = await db.transaction(async (tx) => {
        const [appointment] = await tx.select().from(appointments).where(and(eq(appointments.id, id), eq(appointments.hospitalId, user.hospitalId!))).for("update").limit(1);
        if (!appointment) return { error: "Rendez-vous introuvable.", status: 404 } as const;
        if (appointment.status !== "confirmé" || appointment.scheduledAt.getTime() <= Date.now()) return { error: "Seul un rendez-vous confirmé à venir peut être modifié.", status: 409 } as const;
        const [doctor] = await tx.select({ userId: doctors.userId }).from(doctors).where(and(eq(doctors.id, appointment.doctorId), eq(doctors.hospitalId, user.hospitalId!))).limit(1);
        if (!doctor) return { error: "Rendez-vous introuvable.", status: 404 } as const;
        if (scheduledAt) {
          const [conflict] = await tx.select({ id: appointments.id }).from(appointments).where(and(eq(appointments.doctorId, appointment.doctorId), eq(appointments.scheduledAt, scheduledAt), ne(appointments.status, "annulé"), ne(appointments.id, id))).limit(1);
          if (conflict) return { error: "Ce créneau est déjà réservé. Choisissez une autre heure.", status: 409 } as const;
          await tx.update(appointments).set({ scheduledAt }).where(eq(appointments.id, id));
        } else await tx.update(appointments).set({ status: "annulé" }).where(eq(appointments.id, id));
        const message = scheduledAt ? "Votre rendez-vous a été déplacé par le secrétariat. Consultez votre agenda pour vérifier la nouvelle date." : "Votre rendez-vous a été annulé par le secrétariat. Consultez votre agenda.";
        await tx.insert(notifications).values([{ userId: appointment.patientId, title: scheduledAt ? "Rendez-vous déplacé" : "Rendez-vous annulé", message, category: "rendez-vous" }, ...(doctor ? [{ userId: doctor.userId, title: "Agenda mis à jour", message: "Un rendez-vous a été modifié par le secrétariat. Consultez votre agenda.", category: "rendez-vous" }] : [])]);
        await tx.insert(auditLogs).values({ userId: user.id, action: scheduledAt ? "Rendez-vous déplacé par le secrétariat" : "Rendez-vous annulé par le secrétariat", resource: `Rendez-vous #${id}`, details: scheduledAt?.toISOString() });
        return { userIds: [appointment.patientId, ...(doctor ? [doctor.userId] : [])] } as const;
      });
      if ("error" in outcome && outcome.error) return fail(outcome.error, outcome.status);
      if (outcome.userIds) after(() => sendUserPush([...outcome.userIds]));
      return Response.json({ message: scheduledAt ? "Rendez-vous déplacé. Le patient et le médecin ont été notifiés." : "Rendez-vous annulé. Le patient et le médecin ont été notifiés." });
    }

    if (action === "bookAppointment") {
      if (role !== "patient") return fail("Action réservée aux patients.", 403);
      if (body.careConsent !== true) return fail("Votre accord explicite de partage du dossier est nécessaire pour ce rendez-vous.");
      const doctorId = asNumber(body.doctorId);
      const hospitalId = asNumber(body.hospitalId);
      const scheduledAt = new Date(asText(body.scheduledAt));
      const reason = asText(body.reason) || "Consultation";
      if (!Number.isInteger(doctorId) || !Number.isInteger(hospitalId) || !Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now() || reason.length > 500) return fail("Choisissez un médecin, une date future et un motif valide.");
      const [doctor] = await db.select().from(doctors).where(and(eq(doctors.id, doctorId), eq(doctors.hospitalId, hospitalId))).limit(1);
      if (!doctor || doctor.status !== "actif") return fail("Ce médecin n'est pas disponible dans cet établissement.");
      const [doctorAccount] = await db.select({ isActive: users.isActive }).from(users).where(eq(users.id, doctor.userId)).limit(1);
      if (!doctorAccount?.isActive) return fail("Ce médecin n'est pas disponible dans cet établissement.");
      const [targetHospital] = await db.select({ isActive: hospitals.isActive }).from(hospitals).where(eq(hospitals.id, hospitalId)).limit(1);
      if (!targetHospital?.isActive) return fail("Cet établissement ne reçoit pas de nouveaux rendez-vous pour le moment.");
      const [conflict] = await db.select().from(appointments).where(and(eq(appointments.doctorId, doctorId), eq(appointments.scheduledAt, scheduledAt), ne(appointments.status, "annulé"))).limit(1);
      if (conflict) return fail("Ce créneau est déjà réservé. Choisissez une autre heure.", 409);
      const [appointment] = await db.insert(appointments).values({ patientId: user.id, doctorId, hospitalId, scheduledAt, reason, type: asText(body.type) || "Consultation", status: "confirmé" }).returning();
      await db.insert(careConsents).values({ patientId: user.id, doctorId, hospitalId, purpose: reason.slice(0, 180), source: "rendez-vous", expiresAt: new Date(scheduledAt.getTime() + 90 * 86400000) });
      await db.insert(payments).values({ patientId: user.id, hospitalId, appointmentId: appointment.id, title: `Consultation · ${reason.slice(0, 80)}`, amount: doctor.specialty === "Médecine générale" ? 7500 : 12500, status: "en attente" });
      await createNotifications([
        { userId: user.id, title: "Rendez-vous confirmé", message: "Votre nouveau rendez-vous est confirmé. Consultez votre agenda pour les détails.", category: "rendez-vous" },
        { userId: doctor.userId, title: "Nouveau rendez-vous", message: `Nouveau rendez-vous avec ${user.fullName}.`, category: "rendez-vous" },
      ]);
      await writeAudit(user.id, "Prise de rendez-vous", `Rendez-vous #${appointment.id}`, reason);
      return Response.json({ message: "Votre rendez-vous a été confirmé.", appointment });
    }

    if (action === "rescheduleAppointment") {
      if (role !== "patient") return fail("Action réservée aux patients.", 403);
      const appointmentId = asNumber(body.id);
      const scheduledAt = new Date(asText(body.scheduledAt));
      if (!Number.isInteger(appointmentId) || !Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) return fail("Choisissez une nouvelle date future valide.");
      if (scheduledAt.getTime() > Date.now() + 365 * 86400000) return fail("La date ne peut pas dépasser un an.");
      const [appointment] = await db.select().from(appointments).where(and(eq(appointments.id, appointmentId), eq(appointments.patientId, user.id))).limit(1);
      if (!appointment) return fail("Rendez-vous introuvable.", 404);
      if (appointment.status !== "confirmé") return fail("Seul un rendez-vous confirmé peut être déplacé.");
      const [conflict] = await db.select({ id: appointments.id }).from(appointments)
        .where(and(eq(appointments.doctorId, appointment.doctorId), eq(appointments.scheduledAt, scheduledAt), ne(appointments.status, "annulé"), ne(appointments.id, appointment.id))).limit(1);
      if (conflict) return fail("Ce créneau est déjà réservé. Choisissez une autre heure.", 409);
      await db.update(appointments).set({ scheduledAt }).where(eq(appointments.id, appointment.id));
      const [doctor] = await db.select().from(doctors).where(eq(doctors.id, appointment.doctorId)).limit(1);
      await createNotifications([
        { userId: user.id, title: "Rendez-vous déplacé", message: `Votre rendez-vous est désormais fixé au ${scheduledAt.toLocaleString("fr-FR")}.`, category: "rendez-vous" },
        ...(doctor ? [{ userId: doctor.userId, title: "Rendez-vous déplacé", message: `${user.fullName} a déplacé son rendez-vous au ${scheduledAt.toLocaleString("fr-FR")}.`, category: "rendez-vous" }] : []),
      ]);
      await writeAudit(user.id, "Reprogrammation de rendez-vous", `Rendez-vous #${appointment.id}`, scheduledAt.toISOString());
      return Response.json({ message: "Votre rendez-vous a été déplacé.", scheduledAt: scheduledAt.toISOString() });
    }

    if (action === "cancelAppointment") {
      if (role !== "patient") return fail("Action réservée aux patients.", 403);
      const [appointment] = await db.select().from(appointments).where(and(eq(appointments.id, asNumber(body.id)), eq(appointments.patientId, user.id))).limit(1);
      if (!appointment || appointment.status !== "confirmé") return fail("Ce rendez-vous ne peut plus être annulé.");
      await db.update(appointments).set({ status: "annulé" }).where(eq(appointments.id, appointment.id));
      await createNotifications({ userId: user.id, title: "Rendez-vous annulé", message: "Votre rendez-vous a été annulé avec succès.", category: "rendez-vous" });
      await writeAudit(user.id, "Annulation de rendez-vous", `Rendez-vous #${appointment.id}`);
      return Response.json({ message: "Rendez-vous annulé." });
    }

    if (action === "payBill") {
      return fail("Le paiement en ligne n'est pas activé. Réglez auprès de l'établissement, qui enregistrera le paiement.", 503);
    }

    if (action === "submitSubscriptionPayment") {
      if (!["doctor", "hospital"].includes(role)) return fail("Les abonnements sont réservés aux médecins et établissements.", 403);
      const plan = asText(body.plan);
      const provider = asText(body.provider);
      const senderPhone = asText(body.senderPhone);
      const transactionReference = asText(body.transactionReference).toUpperCase();
      if (!["essentiel", "professionnel"].includes(plan)) return fail("Choisissez une offre valide.");
      if (!["celtiis", "mtn", "moov"].includes(provider)) return fail("Choisissez un opérateur valide.");
      if (!/^\+?[\d ]{8,20}$/.test(senderPhone)) return fail("Saisissez un numéro expéditeur valide.");
      if (transactionReference.length < 5 || transactionReference.length > 100) return fail("Saisissez la référence de transaction (5 à 100 caractères).");
      const [pending] = await db.select({ id: subscriptionPayments.id }).from(subscriptionPayments)
        .where(and(eq(subscriptionPayments.userId, user.id), eq(subscriptionPayments.status, "en attente"))).limit(1);
      if (pending) return fail("Une demande de paiement est déjà en attente de vérification.", 409);
      const [duplicateReference] = await db.select({ id: subscriptionPayments.id }).from(subscriptionPayments)
        .where(eq(subscriptionPayments.transactionReference, transactionReference)).limit(1);
      if (duplicateReference) return fail("Cette référence de transaction a déjà été utilisée.", 409);
      const amount = plan === "essentiel" ? 15000 : 30000;
      const [payment] = await db.insert(subscriptionPayments).values({
        userId: user.id,
        accountRole: role,
        plan,
        amount,
        provider,
        senderPhone,
        transactionReference,
      }).returning();
      await writeAudit(user.id, "Demande d’abonnement", `Paiement #${payment.id}`, `${plan} · ${provider} · à vérifier`);
      return Response.json({ message: "Référence reçue. L’abonnement sera activé après vérification manuelle du transfert.", subscriptionPayment: payment }, { status: 201 });
    }

    if (action === "reviewSubscriptionPayment") {
      if (role !== "admin") return fail("Action réservée à l'administration.", 403);
      const id = asNumber(body.id);
      const decision = asText(body.decision);
      if (!Number.isInteger(id) || !["validé", "refusé"].includes(decision)) return fail("Décision de paiement invalide.");
      const [pending] = await db.select().from(subscriptionPayments)
        .where(and(eq(subscriptionPayments.id, id), eq(subscriptionPayments.status, "en attente"))).limit(1);
      if (!pending) return fail("Cette demande est introuvable ou déjà traitée.", 404);
      const now = new Date();
      let validUntil: Date | null = null;
      if (decision === "validé") {
        const [[latest], [trial]] = await Promise.all([
          db.select({ validUntil: subscriptionPayments.validUntil })
            .from(subscriptionPayments)
            .where(and(eq(subscriptionPayments.userId, pending.userId), eq(subscriptionPayments.status, "validé")))
            .orderBy(desc(subscriptionPayments.validUntil))
            .limit(1),
          db.select({ validUntil: professionalTrials.validUntil })
            .from(professionalTrials)
            .where(eq(professionalTrials.userId, pending.userId))
            .limit(1),
        ]);
        const startsAt = [latest?.validUntil, trial?.validUntil]
          .filter((date): date is Date => date instanceof Date && date > now)
          .sort((a, b) => b.getTime() - a.getTime())[0] || now;
        validUntil = new Date(startsAt.getTime() + 30 * 24 * 60 * 60 * 1000);
      }
      const [updated] = await db.update(subscriptionPayments)
        .set({ status: decision, reviewedAt: now, reviewedBy: user.id, validUntil })
        .where(and(eq(subscriptionPayments.id, id), eq(subscriptionPayments.status, "en attente")))
        .returning();
      if (!updated) return fail("Cette demande vient d'être traitée par un autre administrateur.", 409);
      await createNotifications({
        userId: pending.userId,
        title: decision === "validé" ? "Abonnement activé" : "Paiement d’abonnement refusé",
        message: decision === "validé"
          ? `Votre offre ${pending.plan} est active jusqu’au ${validUntil!.toLocaleDateString("fr-FR")}.`
          : "Votre paiement n’a pas pu être confirmé. Vérifiez la référence et contactez l’administration.",
        category: "info",
      });
      await writeAudit(user.id, decision === "validé" ? "Paiement d’abonnement validé" : "Paiement d’abonnement refusé", `Paiement #${id}`, pending.transactionReference);
      return Response.json({ message: decision === "validé" ? "Paiement confirmé et abonnement activé pour 30 jours." : "Demande de paiement refusée." });
    }

    if (action === "recordPayment") {
      if (!["hospital", "admin"].includes(role)) return fail("Action réservée à l'établissement ou à l'administration.", 403);
      const paymentId = asNumber(body.id);
      const provider = asText(body.provider);
      const reference = asText(body.reference);
      if (!Number.isInteger(paymentId) || !provider || reference.length < 3 || reference.length > 80) return fail("Indiquez un moyen de paiement et une référence valide.");
      const [payment] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
      if (!payment || payment.status !== "en attente") return fail("Facture introuvable ou déjà traitée.");
      if (role === "hospital" && payment.hospitalId !== user.hospitalId) return fail("Accès refusé.", 403);
      await db.transaction(async (tx) => {
        await tx.update(payments).set({ status: "payé", provider, reference }).where(and(eq(payments.id, payment.id), eq(payments.status, "en attente")));
        await tx.insert(notifications).values({ userId: payment.patientId, title: "Paiement enregistré", message: `Votre paiement de ${payment.amount.toLocaleString("fr-FR")} FCFA a été enregistré. Réf. ${reference}.`, category: "paiement" });
        await tx.insert(auditLogs).values({ userId: user.id, action: "Paiement enregistré", resource: `Facture #${payment.id}`, details: `${provider} · ${reference}` });
      });
      after(() => sendUserPush([payment.patientId]));
      return Response.json({ message: "Paiement enregistré." });
    }

    if (action === "planDonation") {
      if (role !== "patient") return fail("Action réservée aux patients.", 403);
      const hospitalId = asNumber(body.hospitalId);
      const donatedAt = new Date(asText(body.date));
      const [hospital] = await db.select().from(hospitals).where(eq(hospitals.id, hospitalId)).limit(1);
      if (!hospital || !Number.isFinite(donatedAt.getTime()) || donatedAt.getTime() < Date.now()) return fail("Choisissez un lieu et une date future.");
      await db.insert(bloodDonations).values({ patientId: user.id, hospitalId, donatedAt, status: "planifié" });
      await createNotifications({ userId: user.id, title: "Don de sang planifié", message: `Votre don de sang à ${hospital.shortName} est planifié. Merci pour votre solidarité !`, category: "don" });
      await writeAudit(user.id, "Planification de don", hospital.shortName);
      return Response.json({ message: "Votre don de sang est planifié. Merci pour votre engagement !" });
    }

    if (action === "cancelDonation") {
      if (role !== "patient") return fail("Action réservée aux patients.", 403);
      const donationId = asNumber(body.id);
      if (!Number.isInteger(donationId) || donationId < 1) return fail("Don invalide.");
      const [donation] = await db.select().from(bloodDonations)
        .where(and(eq(bloodDonations.id, donationId), eq(bloodDonations.patientId, user.id)))
        .limit(1);
      if (!donation || donation.status !== "planifié") return fail("Seul un don planifié peut être annulé.");
      await db.update(bloodDonations).set({ status: "annulé" }).where(eq(bloodDonations.id, donation.id));
      await writeAudit(user.id, "Annulation de don", `Don #${donation.id}`);
      return Response.json({ message: "Votre don planifié a été annulé." });
    }

    if (action === "updateDonationStatus") {
      if (role !== "hospital" || !user.hospitalId) return fail("Accès réservé aux établissements.", 403);
      const donationId = asNumber(body.id);
      const status = asText(body.status);
      const creditStock = body.creditStock === true;
      if (!Number.isInteger(donationId) || donationId < 1 || !["effectué", "annulé"].includes(status)) {
        return fail("Don ou statut invalide.");
      }
      const [donation] = await db.select().from(bloodDonations)
        .where(and(eq(bloodDonations.id, donationId), eq(bloodDonations.hospitalId, user.hospitalId)))
        .limit(1);
      if (!donation || donation.status !== "planifié") {
        return fail("Ce don est introuvable ou déjà clôturé.", 404);
      }
      const [donor] = await db.select({ id: users.id, fullName: users.fullName, bloodGroup: users.bloodGroup })
        .from(users).where(eq(users.id, donation.patientId)).limit(1);
      let creditedGroup: string | null = null;
      await db.transaction(async (tx) => {
        await tx.update(bloodDonations).set({ status }).where(eq(bloodDonations.id, donation.id));
        if (status === "effectué" && creditStock && donor?.bloodGroup) {
          const [stock] = await tx.select().from(bloodStocks)
            .where(and(eq(bloodStocks.hospitalId, user.hospitalId!), eq(bloodStocks.bloodGroup, donor.bloodGroup)))
            .limit(1);
          if (stock) {
            await tx.update(bloodStocks).set({ units: stock.units + 1, updatedAt: new Date() }).where(eq(bloodStocks.id, stock.id));
            creditedGroup = donor.bloodGroup;
          }
        }
        await tx.insert(notifications).values({
          userId: donation.patientId,
          title: status === "effectué" ? "Don de sang enregistré" : "Don de sang annulé",
          message: status === "effectué"
            ? "Merci ! Votre don de sang a été enregistré comme effectué par l’établissement."
            : "Votre rendez-vous de don de sang a été marqué comme annulé par l’établissement.",
          category: "don",
        });
        await tx.insert(auditLogs).values({
          userId: user.id,
          action: status === "effectué" ? "Don de sang effectué" : "Don de sang annulé",
          resource: `Don #${donation.id}`,
          details: creditedGroup ? `Stock ${creditedGroup} +1 poche` : undefined,
        });
      });
      after(() => sendUserPush([donation.patientId]));
      return Response.json({
        message: status === "effectué"
          ? creditedGroup ? `Don enregistré comme effectué (+1 poche ${creditedGroup} ajoutée au stock).` : "Don enregistré comme effectué."
          : "Don annulé.",
      });
    }

    if (action === "addSelfRecord") {
      if (role !== "patient") return fail("Action réservée au patient.", 403);
      const category = asText(body.category);
      const title = asText(body.title);
      const description = asText(body.description);
      const details = asText(body.details);
      if (!["auto-suivi", "allergie", "vaccin", "analyse"].includes(category)) return fail("Catégorie invalide.");
      if (title.length < 3 || title.length > 180) return fail("Indiquez un intitulé de 3 à 180 caractères.");
      if (description.length < 2 || description.length > 2000) return fail("Indiquez une valeur ou observation (2 à 2 000 caractères).");
      if (details.length > 1000) return fail("Les précisions ne doivent pas dépasser 1 000 caractères.");
      const [created] = await db.insert(medicalRecords).values({
        patientId: user.id,
        doctorId: null,
        hospitalId: null,
        category,
        title,
        description,
        details: details || "Saisie personnelle du patient",
      }).returning();
      await writeAudit(user.id, "Ajout d’information de santé personnelle", title, category);
      return Response.json({ message: "Information ajoutée à votre dossier médical.", record: created });
    }

    if (action === "markNotification" || action === "markAllNotifications") {
      if (action === "markAllNotifications") await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, user.id));
      else await db.update(notifications).set({ isRead: true }).where(and(eq(notifications.id, asNumber(body.id)), eq(notifications.userId, user.id)));
      return Response.json({ message: "Notifications mises à jour." });
    }

    if (action === "updateProfile") {
      const fullName = asText(body.fullName);
      const city = asText(body.city);
      const phone = asText(body.phone);
      const email = asText(body.email).toLowerCase() || user.email;
      // Champ absent = inchangé : les formulaires partiels ne doivent pas effacer de données.
      const bloodGroup = body.bloodGroup === undefined ? user.bloodGroup : asText(body.bloodGroup) || null;
      const birthDate = body.birthDate === undefined ? user.birthDate : asText(body.birthDate) || null;
      if (fullName.length < 2 || fullName.length > 180) return fail("Le nom complet doit contenir entre 2 et 180 caractères.");
      if (city.length > 100) return fail("La ville ne doit pas dépasser 100 caractères.");
      if (!/^\+?[0-9 .()-]{8,40}$/.test(phone)) return fail("Le numéro de téléphone est invalide.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail("L'adresse email est invalide.");
      if (bloodGroup && !["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].includes(bloodGroup)) return fail("Groupe sanguin invalide.");
      if (birthDate) {
        const parsed = new Date(`${birthDate}T00:00:00Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || Number.isNaN(parsed.getTime()) || parsed.getTime() > Date.now()) return fail("La date de naissance est invalide.");
        if (parsed.getTime() < Date.now() - 120 * 365.25 * 86400000) return fail("La date de naissance est invalide.");
      }
      const [conflict] = await db.select({ id: users.id, email: users.email, phone: users.phone })
        .from(users).where(and(ne(users.id, user.id), or(eq(users.email, email), eq(users.phone, phone)))).limit(1);
      if (conflict) return fail(conflict.email === email ? "Cette adresse email est déjà utilisée." : "Ce numéro de téléphone est déjà utilisé.", 409);
      await db.update(users).set({ fullName, city, phone, email, bloodGroup, birthDate }).where(eq(users.id, user.id));
      await writeAudit(user.id, "Modification de profil", "Compte utilisateur", email !== user.email ? "Adresse email modifiée" : "Informations personnelles mises à jour");
      return Response.json({ message: "Vos informations ont été mises à jour." });
    }

    if (action === "saveConsultation") {
      if (role !== "doctor") return fail("Action réservée aux médecins.", 403);
      const [doctor] = await db.select().from(doctors).where(eq(doctors.userId, user.id)).limit(1);
      const patientId = asNumber(body.patientId);
      const [patient] = await db.select().from(users).where(and(eq(users.id, patientId), eq(users.role, "patient"))).limit(1);
      const diagnosis = asText(body.diagnosis);
      const reason = asText(body.reason);
      if (!doctor || !patient || diagnosis.length < 3 || reason.length < 3) return fail("Renseignez le patient, le motif et le diagnostic.");
      if (await requireModify(user, patientId)) return fail("Autorisation de modification absente, expirée ou révoquée.", 403);
      const medications: Medication[] = Array.isArray(body.medications) ? body.medications.slice(0, 12).map((item) => { const med = item as Record<string, unknown>; return { name: asText(med.name), dosage: asText(med.dosage), frequency: asText(med.frequency), duration: asText(med.duration) }; }).filter((item) => item.name) : [];
      const warnings = checkInteractions(medications);
      if (warnings.length && body.acknowledgeInteractions !== true) return Response.json({ error: "Vérifiez les interactions avant de valider.", warnings }, { status: 400 });
      const vitals = [
        asText(body.bloodPressure) && `Tension : ${asText(body.bloodPressure)}`,
        asText(body.heartRate) && `Pouls : ${asText(body.heartRate)} bpm`,
        asText(body.temperature) && `Température : ${asText(body.temperature)} °C`,
        asText(body.weightKg) && `Poids : ${asText(body.weightKg)} kg`,
        asText(body.heightCm) && `Taille : ${asText(body.heightCm)} cm`,
      ].filter(Boolean).join(" · ");
      await db.insert(medicalRecords).values({ patientId, doctorId: doctor.id, hospitalId: doctor.hospitalId, category: "consultation", title: `Consultation · ${reason.slice(0, 120)}`, description: diagnosis, details: [vitals, asText(body.notes)].filter(Boolean).join("\n") });
      if (medications.length) await db.insert(prescriptions).values({ patientId, doctorId: doctor.id, hospitalId: doctor.hospitalId, diagnosis, medications, notes: asText(body.notes) });
      const appointmentId = asNumber(body.appointmentId);
      if (Number.isInteger(appointmentId) && appointmentId > 0) await db.update(appointments).set({ status: "terminé" }).where(and(eq(appointments.id, appointmentId), eq(appointments.doctorId, doctor.id), eq(appointments.hospitalId, doctor.hospitalId), eq(appointments.patientId, patientId)));
      await createNotifications({ userId: patientId, title: "Votre consultation est disponible", message: `Le compte rendu${medications.length ? " et l'ordonnance" : ""} de votre consultation viennent d'être ajoutés à votre dossier médical.`, category: "dossier" });
      await writeAudit(user.id, "Consultation enregistrée", `Patient ${patient.npi || patient.id}`, warnings.length ? "Interactions vérifiées par le médecin" : "Compte rendu clinique enregistré");
      return Response.json({ message: "Consultation enregistrée et transmise au patient." });
    }

    if (action === "updateAppointment") {
      if (!["doctor", "hospital"].includes(role)) return fail("Accès refusé.", 403);
      const status = asText(body.status);
      if (!["confirmé", "terminé", "annulé"].includes(status)) return fail("Statut invalide.");
      const [appointment] = await db.select().from(appointments).where(eq(appointments.id, asNumber(body.id))).limit(1);
      if (!appointment) return fail("Rendez-vous introuvable.", 404);
      if (appointment.hospitalId !== await careHospitalId(user)) return fail("Accès refusé.", 403);
      if (role === "doctor") {
        const [doctor] = await db.select().from(doctors).where(eq(doctors.userId, user.id)).limit(1);
        if (!doctor || doctor.id !== appointment.doctorId) return fail("Accès refusé.", 403);
      }
      await db.update(appointments).set({ status }).where(eq(appointments.id, appointment.id));
      await createNotifications({ userId: appointment.patientId, title: "Rendez-vous mis à jour", message: `Le statut de votre rendez-vous est maintenant : ${status}.`, category: "rendez-vous" });
      await writeAudit(user.id, "Statut de rendez-vous", `Rendez-vous #${appointment.id}`, status);
      return Response.json({ message: "Rendez-vous mis à jour." });
    }

    if (action === "addStock" || action === "adjustStock") {
      if (role !== "hospital" || !user.hospitalId) return fail("Accès réservé aux établissements.", 403);
      if (action === "addStock") {
        const name = asText(body.name);
        const quantity = asNumber(body.quantity);
        const minQuantity = asNumber(body.minQuantity);
        if (!name || !Number.isInteger(quantity) || quantity < 0 || !Number.isInteger(minQuantity) || minQuantity < 0) return fail("Données du stock invalides.");
        await db.insert(stockItems).values({ hospitalId: user.hospitalId, name, category: asText(body.category) || "Médicaments", quantity, minQuantity, unit: asText(body.unit) || "unités", price: Math.max(0, asNumber(body.price) || 0), expiryDate: body.expiryDate ? new Date(asText(body.expiryDate)) : null });
        await writeAudit(user.id, "Ajout au stock", name, `${quantity} unités`);
        return Response.json({ message: "Article ajouté au stock." });
      }
      const [item] = await db.select().from(stockItems).where(and(eq(stockItems.id, asNumber(body.id)), eq(stockItems.hospitalId, user.hospitalId))).limit(1);
      const quantity = asNumber(body.quantity);
      if (!item || !Number.isInteger(quantity) || quantity < 0) return fail("Article ou quantité invalide.");
      await db.update(stockItems).set({ quantity }).where(eq(stockItems.id, item.id));
      await writeAudit(user.id, "Mise à jour du stock", item.name, `${item.quantity} → ${quantity}`);
      return Response.json({ message: "Quantité mise à jour." });
    }

    if (action === "addService" || action === "updateService") {
      if (role !== "hospital" || !user.hospitalId) return fail("Accès réservé aux établissements.", 403);
      if (action === "addService") {
        const name = asText(body.name);
        const bedsTotal = asNumber(body.bedsTotal);
        if (!name || !Number.isInteger(bedsTotal) || bedsTotal < 0) return fail("Service ou capacité invalide.");
        await db.insert(hospitalServices).values({ hospitalId: user.hospitalId, name, bedsTotal, bedsOccupied: 0, equipment: asText(body.equipment) });
        await writeAudit(user.id, "Ajout de service", name);
        return Response.json({ message: "Service ajouté." });
      }
      const [service] = await db.select().from(hospitalServices).where(and(eq(hospitalServices.id, asNumber(body.id)), eq(hospitalServices.hospitalId, user.hospitalId))).limit(1);
      const bedsOccupied = asNumber(body.bedsOccupied);
      if (!service || !Number.isInteger(bedsOccupied) || bedsOccupied < 0 || bedsOccupied > service.bedsTotal) return fail("Nombre de lits occupés invalide.");
      await db.update(hospitalServices).set({ bedsOccupied }).where(eq(hospitalServices.id, service.id));
      await writeAudit(user.id, "Mise à jour des lits", service.name, `${bedsOccupied}/${service.bedsTotal}`);
      return Response.json({ message: "Occupation des lits mise à jour." });
    }

    if (action === "createOrder" || action === "updateOrder") {
      if (role !== "hospital" || !user.hospitalId) return fail("Accès réservé aux établissements.", 403);
      if (action === "createOrder") {
        const supplier = asText(body.supplier);
        const itemName = asText(body.itemName);
        const quantity = asNumber(body.quantity);
        if (!supplier || !itemName || !Number.isInteger(quantity) || quantity < 1) return fail("Complétez le fournisseur, l'article et la quantité.");
        await db.insert(purchaseOrders).values({ hospitalId: user.hospitalId, supplier, itemName, quantity, totalCost: Math.max(0, asNumber(body.totalCost) || 0) });
        await writeAudit(user.id, "Commande fournisseur", supplier, `${quantity} × ${itemName}`);
        return Response.json({ message: "Commande créée." });
      }
      const [order] = await db.select().from(purchaseOrders).where(and(eq(purchaseOrders.id, asNumber(body.id)), eq(purchaseOrders.hospitalId, user.hospitalId))).limit(1);
      const status = asText(body.status);
      if (!order || !["commandé", "en livraison", "reçu", "annulé"].includes(status)) return fail("Commande ou statut invalide.");
      const restockItemId = asNumber(body.restockItemId);
      let restockedName: string | null = null;
      await db.transaction(async (tx) => {
        await tx.update(purchaseOrders).set({ status }).where(eq(purchaseOrders.id, order.id));
        if (status === "reçu" && order.status !== "reçu" && Number.isInteger(restockItemId) && restockItemId > 0) {
          const [stock] = await tx.select().from(stockItems)
            .where(and(eq(stockItems.id, restockItemId), eq(stockItems.hospitalId, user.hospitalId!)))
            .limit(1);
          if (stock) {
            await tx.update(stockItems).set({ quantity: stock.quantity + order.quantity }).where(eq(stockItems.id, stock.id));
            restockedName = stock.name;
          }
        }
        await tx.insert(auditLogs).values({
          userId: user.id,
          action: "Suivi de commande",
          resource: `Commande #${order.id}`,
          details: restockedName ? `${status} · +${order.quantity} sur ${restockedName}` : status,
        });
      });
      return Response.json({ message: restockedName ? `Commande marquée reçue et stock « ${restockedName} » réapprovisionné (+${order.quantity}).` : "Commande mise à jour." });
    }

    if (action === "updateBloodStock") {
      if (role !== "hospital" || !user.hospitalId) return fail("Accès réservé aux établissements.", 403);
      const [stock] = await db.select().from(bloodStocks).where(and(eq(bloodStocks.id, asNumber(body.id)), eq(bloodStocks.hospitalId, user.hospitalId))).limit(1);
      const units = asNumber(body.units);
      if (!stock || !Number.isInteger(units) || units < 0) return fail("Quantité invalide.");
      await db.update(bloodStocks).set({ units, updatedAt: new Date() }).where(eq(bloodStocks.id, stock.id));
      await writeAudit(user.id, "Mise à jour du stock de sang", stock.bloodGroup, `${stock.units} → ${units} poches`);
      return Response.json({ message: "Stock de sang mis à jour." });
    }

    if (action === "requestDoctor") {
      if (role !== "hospital" || !user.hospitalId) return fail("Accès réservé aux établissements.", 403);
      const [hospital] = await db.select().from(hospitals).where(eq(hospitals.id, user.hospitalId)).limit(1);
      const applicantName = asText(body.applicantName);
      const email = asText(body.email).toLowerCase();
      if (applicantName.length < 3 || !email.includes("@")) return fail("Nom et email valides requis.");
      await db.insert(accessRequests).values({ applicantName, email, phone: asText(body.phone), role: "doctor", specialty: asText(body.specialty), licenseNumber: asText(body.licenseNumber) || null, organization: hospital?.shortName || "" });
      await writeAudit(user.id, "Demande d'accès médecin", applicantName);
      return Response.json({ message: "Demande transmise à l'administration BTCsanté+." });
    }

    if (action === "createInvoice") {
      if (role !== "hospital" || !user.hospitalId) return fail("Accès réservé aux établissements.", 403);
      const patientId = asNumber(body.patientId);
      const amount = asNumber(body.amount);
      const title = asText(body.title);
      const [patient] = await db.select().from(users).where(and(eq(users.id, patientId), eq(users.role, "patient"))).limit(1);
      if (!patient || !title || !Number.isInteger(amount) || amount < 1) return fail("Patient, libellé ou montant invalide.");
      if (!(await hasCareConsent(user, patientId))) return fail("Ce patient n’a pas autorisé l’établissement.", 403);
      await db.insert(payments).values({ patientId, hospitalId: user.hospitalId, title, amount, status: "en attente" });
      await createNotifications({ userId: patientId, title: "Nouvelle facture", message: `Une facture de ${amount.toLocaleString("fr-FR")} FCFA est disponible.`, category: "paiement" });
      await writeAudit(user.id, "Création de facture", patient.fullName, `${amount} FCFA`);
      return Response.json({ message: "Facture envoyée au patient." });
    }

    if (action === "reviewAccess") {
      if (role !== "admin") return fail("Accès réservé à l'administration.", 403);
      const [access] = await db.select().from(accessRequests).where(eq(accessRequests.id, asNumber(body.id))).limit(1);
      const decision = asText(body.decision);
      if (!access || access.status !== "en attente" || !["approuvé", "refusé"].includes(decision)) return fail("Demande déjà traitée ou décision invalide.");
      let credentials: { email: string; password: string; role: string } | undefined;
      if (decision === "approuvé") {
        const [existing] = await db.select().from(users).where(eq(users.email, access.email)).limit(1);
        if (existing) return fail("Un compte utilise déjà cette adresse email.", 409);
        if (access.phone) {
          const [phoneTaken] = await db.select({ id: users.id }).from(users).where(eq(users.phone, access.phone)).limit(1);
          if (phoneTaken) return fail("Un compte utilise déjà ce numéro de téléphone.", 409);
        }
        const allHospitals = await db.select().from(hospitals);
        const organization = (access.organization || "").toLowerCase();
        const candidates = allHospitals.filter((item) => item.shortName.toLowerCase() === organization || item.name.toLowerCase() === organization);
        if ((access.role === "secretary" || (access.role === "nurse" && organization)) && candidates.length !== 1) return fail("Établissement introuvable ou ambigu. Vérifiez son nom exact et son rattachement avant approbation.");
        const matched = candidates[0];
        if ((!matched || !matched.isActive) && (!isLimitedProfessional(access.role) || access.role === "secretary" || (access.role === "nurse" && Boolean(organization)))) return fail("Établissement introuvable. Créez d'abord l'établissement concerné dans Établissements.");
        if (access.role === "nurse" && matched && body.verifiedClinicalStaff !== true) return fail("Confirmez la vérification de l’identité, de la profession et de l’affectation infirmière.", 400);
        if (access.role === "doctor" && !access.licenseNumber) return fail("Numéro d'ordre manquant. Demandez au médecin de compléter sa demande.");
        const password = temporaryPassword();
        const passwordHash = await hash(password, 12);
        await db.transaction(async (tx) => {
          const [createdUser] = await tx.insert(users).values({ fullName: access.applicantName, email: access.email, phone: access.phone || null, passwordHash, role: access.role, hospitalId: matched?.id ?? null, careAccessVerified: access.role === "nurse" && Boolean(matched) && body.verifiedClinicalStaff === true, city: matched?.city ?? null, mustChangePassword: true }).returning();
          if (access.role === "doctor") await tx.insert(doctors).values({ userId: createdUser.id, hospitalId: matched!.id, specialty: access.specialty || "Médecine générale", licenseNumber: access.licenseNumber!, yearsExperience: 0, status: "actif" });
          const trialStartedAt = new Date();
          if (["doctor", "hospital"].includes(access.role)) await tx.insert(professionalTrials).values({ userId: createdUser.id, startedAt: trialStartedAt, validUntil: new Date(trialStartedAt.getTime() + 30 * 24 * 60 * 60 * 1000) });
          await tx.update(accessRequests).set({ status: decision, reviewedAt: new Date() }).where(eq(accessRequests.id, access.id));
          await tx.insert(auditLogs).values({ userId: user.id, action: "Accès approuvé", resource: access.applicantName, details: ["doctor", "hospital"].includes(access.role) ? `${access.role} · essai gratuit de 30 jours` : `${access.role} · compte limité` });
        });
        const invitation = await sendAccountInvitation({ to: access.email, fullName: access.applicantName, temporaryPassword: password, supportEmail: process.env.ADMIN_SUPPORT_EMAIL, hasTrial: ["doctor", "hospital"].includes(access.role), secretary: access.role === "secretary", attachedNurse: access.role === "nurse" && Boolean(matched) });
        credentials = { email: access.email, password, role: access.role };
        return Response.json({
          message: invitation.sent
            ? `Demande approuvée. Les identifiants temporaires ont été envoyés par e-mail.${access.role === "secretary" ? " Le compte est limité aux rendez-vous de son établissement." : access.role === "nurse" && matched ? " Ce compte est rattaché à l’établissement : consultation autorisée uniquement." : isLimitedProfessional(access.role) ? " Le compte est limité aux notifications." : " L’essai gratuit de 30 jours commence aujourd’hui."}`
            : `Demande approuvée. Communiquez les identifiants temporaires par un canal sécurisé.${access.role === "secretary" ? " Le compte est limité aux rendez-vous de son établissement." : access.role === "nurse" && matched ? " Ce compte est rattaché à l’établissement : consultation autorisée uniquement." : isLimitedProfessional(access.role) ? " Le compte est limité aux notifications." : " L’essai gratuit de 30 jours commence aujourd’hui."}`,
          credentials: invitation.sent ? undefined : credentials,
          emailSent: invitation.sent,
        });
      }
      await db.update(accessRequests).set({ status: decision, reviewedAt: new Date() }).where(eq(accessRequests.id, access.id));
      await writeAudit(user.id, "Accès refusé", access.applicantName, access.role);
      return Response.json({ message: "Demande refusée." });
    }

    if (action === "setNurseCareAccess") {
      if (role !== "admin") return fail("Action réservée à l'administration.", 403);
      const targetId = asNumber(body.userId);
      const enabled = body.enabled === true;
      if (body.enabled !== true && body.enabled !== false) return fail("Décision invalide.");
      const [target] = await db.select().from(users).where(and(eq(users.id, targetId), eq(users.role, "nurse"))).limit(1);
      if (!target) return fail("Compte infirmier introuvable.", 404);
      let hospitalId = target.hospitalId;
      if (enabled) {
        if (body.verifiedClinicalStaff !== true) return fail("Confirmez la vérification de l’identité, de la profession et de l’affectation.");
        hospitalId = asNumber(body.hospitalId);
        if (!Number.isInteger(hospitalId) || hospitalId < 1) return fail("Sélectionnez un établissement actif.");
        const [hospital] = await db.select({ id: hospitals.id, isActive: hospitals.isActive }).from(hospitals).where(eq(hospitals.id, hospitalId)).limit(1);
        if (!hospital?.isActive) return fail("Sélectionnez un établissement actif.");
        if (!target.isActive) return fail("Ce compte infirmier est désactivé.");
      }
      await db.transaction(async (tx) => {
        await tx.update(users).set({ hospitalId, careAccessVerified: enabled }).where(eq(users.id, target.id));
        await tx.update(sessions).set({ revokedAt: new Date() }).where(and(eq(sessions.userId, target.id), isNull(sessions.revokedAt)));
        await tx.insert(auditLogs).values({ userId: user.id, action: enabled ? "Accès infirmier vérifié" : "Accès infirmier retiré", resource: `Compte #${target.id}`, details: enabled ? `Établissement #${hospitalId} · vérification attestée par l'administration` : "Accès clinique et accueil retirés" });
        await tx.insert(notifications).values({ userId: target.id, title: "Droits du compte mis à jour", message: enabled ? "Votre accès infirmier à l'établissement a été activé. Reconnectez-vous." : "Votre accès infirmier à l'établissement a été retiré. Reconnectez-vous.", category: "securite" });
      });
      after(() => sendUserPush([target.id]));
      return Response.json({ message: enabled ? "Accès infirmier vérifié. Le professionnel doit se reconnecter." : "Accès infirmier retiré. Le professionnel doit se reconnecter." });
    }

    if (action === "issuePasswordReset") {
      if (role !== "admin") return fail("Action réservée à l'administration.", 403);
      const targetId = asNumber(body.userId);
      const [target] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
      if (!target) return fail("Utilisateur introuvable.", 404);
      const { code, expiresAt } = await issueResetCode(target.id, "admin");
      await createNotifications({ userId: target.id, title: "Réinitialisation de mot de passe", message: "Un code de réinitialisation a été émis par l'administration. Il expire dans 30 minutes.", category: "securite" });
      await writeAudit(user.id, "Émission d'un code de réinitialisation", `Utilisateur #${target.id}`, "Code à usage unique, 30 minutes");
      return Response.json({ message: `Code de réinitialisation généré pour ${target.email}. Transmettez-le après vérification d'identité.`, code, email: target.email, expiresAt: expiresAt.toISOString() });
    }

    if (action === "toggleUser") {
      if (role !== "admin") return fail("Accès réservé à l'administration.", 403);
      const [target] = await db.select().from(users).where(eq(users.id, asNumber(body.id))).limit(1);
      if (!target || target.id === user.id) return fail("Vous ne pouvez pas modifier votre propre compte ici.");
      await db.update(users).set({ isActive: !target.isActive }).where(eq(users.id, target.id));
      if (target.isActive) await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.userId, target.id));
      await writeAudit(user.id, target.isActive ? "Désactivation de compte" : "Activation de compte", target.fullName);
      return Response.json({ message: `Compte ${target.isActive ? "désactivé" : "activé"}.` });
    }

    if (action === "setDoctorStatus") {
      if (role !== "admin") return fail("Accès réservé à l'administration.", 403);
      const doctorId = asNumber(body.id);
      const status = asText(body.status);
      if (!["actif", "suspendu", "inactif"].includes(status)) return fail("Statut de médecin invalide.");
      const [doctor] = await db.select().from(doctors).where(eq(doctors.id, doctorId)).limit(1);
      if (!doctor) return fail("Médecin introuvable.", 404);
      const [doctorUser] = await db.select().from(users).where(eq(users.id, doctor.userId)).limit(1);
      if (!doctorUser) return fail("Compte du médecin introuvable.", 404);
      const suspended = status !== "actif";
      await db.transaction(async (tx) => {
        await tx.update(doctors).set({ status }).where(eq(doctors.id, doctorId));
        // Suspension : le compte ne peut plus se connecter et toutes ses sessions tombent immédiatement.
        if (suspended && doctorUser.isActive) await tx.update(users).set({ isActive: false }).where(eq(users.id, doctor.userId));
        if (suspended) await tx.update(sessions).set({ revokedAt: new Date() }).where(and(eq(sessions.userId, doctor.userId), isNull(sessions.revokedAt)));
        if (!suspended && !doctorUser.isActive) await tx.update(users).set({ isActive: true }).where(eq(users.id, doctor.userId));
        await tx.insert(auditLogs).values({
          userId: user.id,
          action: suspended ? "Suspension de médecin" : "Réactivation de médecin",
          resource: doctorUser.fullName,
          details: `Statut clinique : ${doctor.status} → ${status}`,
        });
      });
      return Response.json({ message: suspended ? "Médecin suspendu. Ses sessions ont été révoquées et il n'est plus réservable." : "Médecin réactivé." });
    }

    if (action === "updateHospital") {
      if (role !== "admin") return fail("Accès réservé à l'administration.", 403);
      const hospitalId = asNumber(body.id);
      const [hospital] = await db.select().from(hospitals).where(eq(hospitals.id, hospitalId)).limit(1);
      if (!hospital) return fail("Établissement introuvable.", 404);
      const name = asText(body.name) || hospital.name;
      const shortName = asText(body.shortName) || hospital.shortName;
      const city = asText(body.city) || hospital.city;
      const address = asText(body.address) || hospital.address;
      const phone = asText(body.phone) || hospital.phone;
      const type = asText(body.type) || hospital.type;
      const latitude = body.latitude === undefined || body.latitude === "" ? hospital.latitude : asNumber(body.latitude);
      const longitude = body.longitude === undefined || body.longitude === "" ? hospital.longitude : asNumber(body.longitude);
      const bedsTotal = body.bedsTotal === undefined || body.bedsTotal === "" ? hospital.bedsTotal : asNumber(body.bedsTotal);
      const bedsOccupied = body.bedsOccupied === undefined || body.bedsOccupied === "" ? hospital.bedsOccupied : asNumber(body.bedsOccupied);
      if (name.length < 3 || shortName.length < 2 || city.length < 2 || address.length < 5 || phone.length < 8) return fail("Complétez le nom, le sigle, la ville, l'adresse et le téléphone.");
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return fail("Coordonnées géographiques invalides.");
      if (!Number.isInteger(bedsTotal) || bedsTotal < 0 || !Number.isInteger(bedsOccupied) || bedsOccupied < 0) return fail("Capacité en lits invalide.");
      if (bedsOccupied > bedsTotal) return fail("Les lits occupés ne peuvent pas dépasser la capacité totale.");
      await db.update(hospitals).set({ name, shortName, city, address, phone, type, latitude, longitude, bedsTotal, bedsOccupied }).where(eq(hospitals.id, hospitalId));
      await writeAudit(user.id, "Modification d'établissement", shortName, `${city} · ${bedsOccupied}/${bedsTotal} lits`);
      return Response.json({ message: "Établissement mis à jour." });
    }

    if (action === "toggleHospital") {
      if (role !== "admin") return fail("Accès réservé à l'administration.", 403);
      const [hospital] = await db.select().from(hospitals).where(eq(hospitals.id, asNumber(body.id))).limit(1);
      if (!hospital) return fail("Établissement introuvable.", 404);
      const nextActive = !hospital.isActive;
      const restoreStaff = body.restoreStaff === true;
      await db.transaction(async (tx) => {
        await tx.update(hospitals).set({ isActive: nextActive }).where(eq(hospitals.id, hospital.id));
        // Fermeture : les comptes rattachés perdent l'accès immédiatement.
        if (!nextActive) {
          const staff = await tx.select({ id: users.id }).from(users).where(eq(users.hospitalId, hospital.id));
          if (staff.length) await tx.update(users).set({ isActive: false }).where(eq(users.hospitalId, hospital.id));
          for (const member of staff) {
            await tx.update(sessions).set({ revokedAt: new Date() }).where(and(eq(sessions.userId, member.id), isNull(sessions.revokedAt)));
          }
        }
        // Réouverture : l'administrateur peut restaurer d'un coup l'accès des comptes rattachés.
        if (nextActive && restoreStaff) await tx.update(users).set({ isActive: true }).where(eq(users.hospitalId, hospital.id));
        await tx.insert(auditLogs).values({
          userId: user.id,
          action: nextActive ? "Réouverture d'établissement" : "Fermeture d'établissement",
          resource: hospital.shortName,
          details: nextActive
            ? restoreStaff ? "Comptes rattachés réactivés automatiquement" : "Comptes rattachés laissés inactifs"
            : "Comptes rattachés désactivés et sessions révoquées",
        });
      });
      const restoredMessage = nextActive
        ? restoreStaff ? "Établissement réactivé. Les comptes rattachés ont retrouvé leur accès." : "Établissement réactivé. Les comptes rattachés restent inactifs jusqu'à réactivation manuelle."
        : "Établissement désactivé. Les comptes rattachés ont été désactivés et déconnectés.";
      return Response.json({ message: restoredMessage });
    }

    if (action === "deleteAccount") {
      if (role !== "admin") return fail("Accès réservé à l'administration.", 403);
      const targetId = asNumber(body.id);
      if (targetId === user.id) return fail("Vous ne pouvez pas supprimer votre propre compte administrateur.");
      const [target] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
      if (!target) return fail("Utilisateur introuvable.", 404);
      if (target.role === "admin") return fail("Un compte administrateur ne peut pas être supprimé depuis cette interface.");
      const [doctor] = await db.select({ id: doctors.id }).from(doctors).where(eq(doctors.userId, target.id)).limit(1);
      const [records] = await db.select({ id: medicalRecords.id }).from(medicalRecords).where(eq(medicalRecords.patientId, target.id)).limit(1);
      const [documents] = await db.select({ id: medicalDocuments.id }).from(medicalDocuments).where(eq(medicalDocuments.patientId, target.id)).limit(1);
      const [scripts] = await db.select({ id: prescriptions.id }).from(prescriptions).where(eq(prescriptions.patientId, target.id)).limit(1);
      const [bill] = await db.select({ id: payments.id }).from(payments).where(eq(payments.patientId, target.id)).limit(1);
      const [admission] = await db.select({ id: hospitalAdmissions.id }).from(hospitalAdmissions).where(or(eq(hospitalAdmissions.patientId, target.id), eq(hospitalAdmissions.registeredBy, target.id))).limit(1);
      if (admission) return fail("Ce compte est lié à une prise en charge enregistrée. Désactivez-le et traitez la demande selon la procédure de conservation et d’effacement.", 409);
      if (doctor || records || documents || scripts) {
        return fail("Ce compte porte des données cliniques : la suppression est refusée. Désactivez le compte et traitez une demande d'effacement conforme.", 409);
      }
      if (bill) {
        return fail("Ce compte est lié à des écritures financières : la suppression effacerait la traçabilité des paiements. Désactivez le compte.", 409);
      }
      await db.transaction(async (tx) => {
        await tx.update(accessRequests).set({ reviewedAt: new Date() }).where(eq(accessRequests.email, target.email));
        await tx.delete(sessions).where(eq(sessions.userId, target.id));
        await tx.delete(notifications).where(eq(notifications.userId, target.id));
        await tx.delete(careConsents).where(eq(careConsents.patientId, target.id));
        await tx.delete(passwordResets).where(eq(passwordResets.userId, target.id));
        await tx.delete(privacyRequests).where(eq(privacyRequests.patientId, target.id));
        await tx.delete(bloodDonations).where(eq(bloodDonations.patientId, target.id));
        await tx.delete(appointments).where(eq(appointments.patientId, target.id));
        // Le journal d'audit est conservé mais détaché du compte : la clé étrangère est
        // nullable, on remet user_id à NULL pour garder les lignes sans lien vers un compte supprimé.
        await tx.update(auditLogs).set({ userId: null }).where(eq(auditLogs.userId, target.id));
        await tx.delete(users).where(eq(users.id, target.id));
        await tx.insert(auditLogs).values({ userId: user.id, action: "Suppression de compte", resource: target.email, details: `${target.role} · ${target.id} · journal d'audit conservé et détaché` });
      });
      return Response.json({ message: "Compte supprimé. L'historique d'audit est conservé." });
    }

    if (action === "sendNotification") {
      if (role !== "admin") return fail("Accès réservé à l'administration.", 403);
      const title = asText(body.title);
      const message = asText(body.message);
      const audience = asText(body.audience) || "all";
      const category = asText(body.category) || "annonce";
      if (title.length < 3 || title.length > 180) return fail("Le titre doit contenir entre 3 et 180 caractères.");
      if (message.length < 5 || message.length > 900) return fail("Le message doit contenir entre 5 et 900 caractères.");
      if (!["all", "patient", "doctor", "hospital"].includes(audience)) return fail("Audience inconnue.");
      if (!["annonce", "securite", "maintenance", "info"].includes(category)) return fail("Catégorie inconnue.");
      const recipients = audience === "all"
        ? await db.select({ id: users.id }).from(users).where(eq(users.isActive, true))
        : await db.select({ id: users.id }).from(users).where(and(eq(users.isActive, true), eq(users.role, audience)));
      const publicAnnouncement = audience === "all" && body.publicAnnouncement === true;
      if (!recipients.length && !publicAnnouncement) return fail("Aucun destinataire actif pour cette audience.", 409);
      // Insertion par lots : Postgres limite le nombre de paramètres par requête.
      for (let index = 0; index < recipients.length; index += 200) {
        const batch = recipients.slice(index, index + 200);
        await createNotifications(batch.map((recipient) => ({ userId: recipient.id, title, message, category })));
      }
      if (publicAnnouncement) after(() => sendPublicPush(title, message));
      await writeAudit(user.id, "Notification diffusée", `Audience : ${audience}`, `${recipients.length} destinataire(s) · ${title}`);
      return Response.json({ message: `Notification enregistrée pour ${recipients.length} compte(s). Les alertes push dépendent des appareils et du réseau.`, recipients: recipients.length });
    }

    if (action === "createHospital") {
      if (role !== "admin") return fail("Accès réservé à l'administration.", 403);
      const name = asText(body.name);
      const shortName = asText(body.shortName);
      const city = asText(body.city);
      const address = asText(body.address);
      const phone = asText(body.phone);
      const type = asText(body.type) || "Hôpital public";
      const latitude = asNumber(body.latitude);
      const longitude = asNumber(body.longitude);
      const bedsTotal = asNumber(body.bedsTotal);
      if (name.length < 3 || shortName.length < 2 || city.length < 2 || address.length < 5 || phone.length < 8) return fail("Complétez le nom, le sigle, la ville, l'adresse et le téléphone.");
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return fail("Coordonnées géographiques invalides.");
      if (!Number.isInteger(bedsTotal) || bedsTotal < 0) return fail("Capacité en lits invalide.");
      const [hospital] = await db.insert(hospitals).values({ name, shortName, city, address, phone, type, latitude, longitude, bedsTotal, bedsOccupied: 0 }).returning();
      await writeAudit(user.id, "Création d'établissement", hospital.shortName, hospital.city);
      return Response.json({ message: "Établissement créé.", hospital });
    }

    if (action === "createHospitalWithAccount") {
      if (role !== "admin") return fail("Accès réservé à l'administration.", 403);
      const name = asText(body.name);
      const shortName = asText(body.shortName);
      const city = asText(body.city);
      const address = asText(body.address);
      const hospitalPhone = asText(body.phone);
      const type = asText(body.type) || "Hôpital public";
      const latitude = asNumber(body.latitude);
      const longitude = asNumber(body.longitude);
      const bedsTotal = asNumber(body.bedsTotal);
      const fullName = asText(body.accountFullName);
      const email = asText(body.accountEmail).toLowerCase();
      const phone = asText(body.accountPhone);

      if (name.length < 3 || shortName.length < 2 || city.length < 2 || address.length < 5 || hospitalPhone.length < 8) {
        return fail("Complétez le nom, le sigle, la ville, l'adresse et le téléphone de l'établissement.");
      }
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return fail("Coordonnées géographiques invalides.");
      if (!Number.isInteger(bedsTotal) || bedsTotal < 0) return fail("Capacité en lits invalide.");
      if (fullName.length < 2 || fullName.length > 180 || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || phone.length < 8 || phone.length > 40) {
        return fail("Renseignez le nom, l'e-mail et le téléphone valides du responsable.");
      }
      const [existing] = await db.select({ id: users.id }).from(users).where(or(eq(users.email, email), eq(users.phone, phone))).limit(1);
      if (existing) return fail("Cet e-mail ou ce téléphone est déjà utilisé par un compte.", 409);

      const password = temporaryPassword();
      const passwordHash = await hash(password, 12);
      const [hospital, account] = await db.transaction(async (tx) => {
        const [createdHospital] = await tx.insert(hospitals).values({
          name, shortName, city, address, phone: hospitalPhone, type, latitude, longitude, bedsTotal, bedsOccupied: 0,
        }).returning();
        const [createdAccount] = await tx.insert(users).values({
          fullName, email, phone, passwordHash, role: "hospital", city, hospitalId: createdHospital.id, mustChangePassword: true,
        }).returning();
        const trialStartedAt = new Date();
        await tx.insert(professionalTrials).values({ userId: createdAccount.id, startedAt: trialStartedAt, validUntil: new Date(trialStartedAt.getTime() + 30 * 24 * 60 * 60 * 1000) });
        await tx.insert(auditLogs).values([
          { userId: user.id, action: "Création d'établissement", resource: createdHospital.shortName, details: createdHospital.city },
          { userId: user.id, action: "Création de compte", resource: createdAccount.email, details: `hospital · ${createdHospital.shortName} · essai gratuit de 30 jours` },
        ]);
        return [createdHospital, createdAccount];
      });

      const invitation = await sendAccountInvitation({
        to: email,
        fullName,
        temporaryPassword: password,
        supportEmail: process.env.ADMIN_SUPPORT_EMAIL,
      });
      await writeAudit(user.id, "Invitation de compte", email, invitation.sent ? "Transmise par email" : `Remise manuelle${invitation.reason ? ` (${invitation.reason})` : ""}`);
      return Response.json({
        message: invitation.sent
          ? "Établissement et compte créés. Les identifiants ont été envoyés par email au responsable."
          : "Établissement et compte créés. Transmettez le mot de passe temporaire au responsable par un canal sécurisé.",
        credentials: { email, password, role: "hospital" },
        emailSent: invitation.sent,
        hospital: { id: hospital.id },
        user: { id: account.id },
      });
    }

    if (action === "createUser") {
      if (role !== "admin") return fail("Accès réservé à l'administration.", 403);
      const targetRole = asText(body.role);
      if (!["patient", "doctor", "hospital"].includes(targetRole)) return fail("Rôle invalide.");
      const fullName = asText(body.fullName);
      const email = asText(body.email).toLowerCase();
      const phone = asText(body.phone);
      const city = asText(body.city) || "Cotonou";
      if (fullName.length < 2 || !email.includes("@") || phone.length < 8) return fail("Nom, email et téléphone valides requis.");
      const [existing] = await db.select({ id: users.id }).from(users).where(or(eq(users.email, email), eq(users.phone, phone))).limit(1);
      if (existing) return fail("Cet email ou ce téléphone est déjà utilisé.", 409);
      let hospitalId: number | null = null;
      if (targetRole === "doctor" || targetRole === "hospital") {
        hospitalId = asNumber(body.hospitalId);
        if (!Number.isInteger(hospitalId) || hospitalId < 1) return fail("Sélectionnez un établissement actif.");
        const [hospital] = await db.select().from(hospitals).where(eq(hospitals.id, hospitalId)).limit(1);
        if (!hospital || !hospital.isActive) return fail("Sélectionnez un établissement actif.");
      }
      const specialty = asText(body.specialty);
      const licenseNumber = asText(body.licenseNumber);
      if (targetRole === "doctor" && (specialty.length < 2 || licenseNumber.length < 3)) return fail("Spécialité et numéro d'ordre requis pour un médecin.");
      const password = temporaryPassword();
      const passwordHash = await hash(password, 12);
      const npi = targetRole === "patient" ? `SP-${new Date().getFullYear()}-${randomInt(100000, 999999)}` : null;
      const bloodGroup = asText(body.bloodGroup) || null;
      const [created] = await db.transaction(async (tx) => {
        const [createdUser] = await tx.insert(users).values({ fullName, email, phone, passwordHash, role: targetRole, npi, bloodGroup, city, hospitalId, mustChangePassword: true }).returning();
        if (targetRole === "doctor" && hospitalId) await tx.insert(doctors).values({ userId: createdUser.id, hospitalId, specialty, licenseNumber, yearsExperience: Math.max(0, asNumber(body.yearsExperience) || 0), status: "actif" });
        if (targetRole === "doctor" || targetRole === "hospital") {
          const trialStartedAt = new Date();
          await tx.insert(professionalTrials).values({ userId: createdUser.id, startedAt: trialStartedAt, validUntil: new Date(trialStartedAt.getTime() + 30 * 24 * 60 * 60 * 1000) });
        }
        await tx.insert(auditLogs).values({ userId: user.id, action: "Création de compte", resource: createdUser.email, details: targetRole === "patient" ? targetRole : `${targetRole} · essai gratuit de 30 jours` });
        return [createdUser];
      });
      // Le mot de passe temporaire n'est plus seulement affiché à l'écran : si un
      // transport est configuré, il part directement au titulaire, et
      // l'administrateur n'a plus à le recopier par un canal improvisé.
      const invitation = await sendAccountInvitation({
        to: email,
        fullName,
        temporaryPassword: password,
        supportEmail: process.env.ADMIN_SUPPORT_EMAIL,
      });
      await writeAudit(user.id, "Invitation de compte", email, invitation.sent ? "Transmise par email" : `Remise manuelle${invitation.reason ? ` (${invitation.reason})` : ""}`);
      return Response.json({
        message: invitation.sent
          ? "Compte créé. Les identifiants ont été envoyés par email au titulaire."
          : "Compte créé. Transmettez le mot de passe temporaire par un canal sécurisé.",
        credentials: { email, password, role: targetRole },
        emailSent: invitation.sent,
        user: { id: created.id },
      });
    }

    if (action === "requestConsent") {
      // Demande faite par un professionnel : elle ne donne AUCUN accès tant que
      // le patient ne l'a pas accordée explicitement.
      if (!["doctor", "hospital"].includes(role)) return fail("Action réservée aux professionnels de santé.", 403);
      const patientId = asNumber(body.patientId);
      const [patient] = await db.select().from(users).where(and(eq(users.id, patientId), eq(users.role, "patient"))).limit(1);
      if (!patient) return fail("Patient introuvable.");
      const message = asText(body.message);
      if (message.length < 10 || message.length > 400) return fail("Précisez le motif de votre demande en 10 à 400 caractères.");

      let doctorId: number | null = null;
      let hospitalId = await careHospitalId(user);
      if (!hospitalId) return fail("Établissement rattaché indisponible.", 403);
      if (role === "doctor") {
        const [doctor] = await db.select().from(doctors).where(eq(doctors.userId, user.id)).limit(1);
        if (!doctor || doctor.status !== "actif") return fail("Votre compte médecin n'est pas actif.", 403);
        doctorId = doctor.id;
        hospitalId = doctor.hospitalId;
      }
      if (!hospitalId) return fail("Aucun établissement de rattachement.", 400);

      const [existing] = await db.select().from(careConsents).where(and(
        eq(careConsents.patientId, patientId),
        eq(careConsents.status, "en attente"),
        isNull(careConsents.revokedAt),
        doctorId ? eq(careConsents.doctorId, doctorId) : and(eq(careConsents.hospitalId, hospitalId), isNull(careConsents.doctorId)),
      )).limit(1);
      if (existing) return fail("Une demande est déjà en attente de la décision de ce patient.", 409);

      await db.insert(careConsents).values({
        patientId, doctorId, hospitalId,
        purpose: message.slice(0, 180),
        requestMessage: message,
        source: role === "doctor" ? "demande-médecin" : "demande-établissement",
        status: "en attente",
        requestedAt: new Date(),
        // La demande expire d'elle-même : une autorisation ne doit pas rester
        // ouverte indéfiniment sans décision.
        expiresAt: new Date(Date.now() + 30 * 86400000),
        canView: true, canModify: false, canViewDocuments: true,
      });
      const asker = role === "doctor" ? "Un médecin" : "Un établissement de santé";
      await createNotifications({
        userId: patientId,
        title: "Nouvelle demande d’accès à votre dossier",
        message: `${asker} demande à consulter votre dossier médical. Motif : ${message.slice(0, 140)}. Vous seul décidez d’accepter ou de refuser.`,
        category: "securite",
      });
      await writeAudit(user.id, "Demande d'accès déposée", `Patient ${patient.npi || patient.id}`, "Demande transmise au patient");
      return Response.json({ message: "Demande transmise au patient. Aucun accès n'est ouvert avant sa décision." });
    }

    if (action === "decideConsent") {
      // Décision du patient sur une demande : accorder (avec ou sans
      // modification) ou refuser. Seul le patient concerné peut décider.
      if (role !== "patient") return fail("Accès réservé au patient.", 403);
      const id = asNumber(body.id);
      const [grant] = await db.select().from(careConsents).where(and(eq(careConsents.id, id), eq(careConsents.patientId, user.id))).limit(1);
      if (!grant) return fail("Demande introuvable.", 404);
      if (grant.revokedAt) return fail("Cette demande a déjà été clôturée.");
      if (grant.status !== "en attente") return fail("Cette demande a déjà reçu une décision.", 409);
      if (!["accorder", "refuser"].includes(asText(body.decision))) return fail("Choisissez explicitement accorder ou refuser.");
      if (grant.expiresAt <= new Date()) return fail("Cette demande a expiré.", 409);

      if (body.decision === "refuser") {
        const [updated] = await db.update(careConsents).set({ status: "refusé", decidedAt: new Date() }).where(and(eq(careConsents.id, id), eq(careConsents.patientId, user.id), eq(careConsents.status, "en attente"), isNull(careConsents.revokedAt), gt(careConsents.expiresAt, new Date()))).returning({ id: careConsents.id });
        if (!updated) return fail("Cette demande a déjà été traitée ou a expiré.", 409);
        await writeAudit(user.id, "Demande d'accès refusée", `Consentement #${id}`, "Décision du patient");
        return Response.json({ message: "Demande refusée. Le professionnel en est informé." });
      }

      const canModify = body.canModify === true;
      const canViewDocuments = body.canViewDocuments !== false;
      const [updated] = await db.update(careConsents).set({
        status: "accordé",
        decidedAt: new Date(),
        canView: true,
        canModify,
        canViewDocuments,
        expiresAt: new Date(Date.now() + 30 * 86400000),
      }).where(and(eq(careConsents.id, id), eq(careConsents.patientId, user.id), eq(careConsents.status, "en attente"), isNull(careConsents.revokedAt), gt(careConsents.expiresAt, new Date()))).returning({ id: careConsents.id });
      if (!updated) return fail("Cette demande a déjà été traitée ou a expiré.", 409);
      await writeAudit(user.id, "Demande d'accès accordée", `Consentement #${id}`, canModify ? "Consultation + modification" : "Consultation seule");
      return Response.json({ message: canModify ? "Accès accordé pour 30 jours, modification incluse." : "Accès en consultation accordé pour 30 jours." });
    }

    if (action === "grantConsent") {
      if (role !== "patient") return fail("Accès réservé au patient.", 403);
      const doctorId = asNumber(body.doctorId);
      const [doctor] = await db.select().from(doctors).where(eq(doctors.id, doctorId)).limit(1);
      if (!doctor || doctor.status !== "actif") return fail("Médecin invalide.");
      const purpose = asText(body.purpose);
      if (purpose.length < 5 || purpose.length > 180) return fail("Indiquez le motif précis de ce partage.");
      await db.insert(careConsents).values({
        patientId: user.id, doctorId, hospitalId: doctor.hospitalId, purpose, source: "patient",
        status: "accordé", decidedAt: new Date(),
        canView: true, canModify: body.canModify === true, canViewDocuments: body.canViewDocuments !== false,
        expiresAt: new Date(Date.now() + 30 * 86400000),
      });
      await writeAudit(user.id, "Consentement accordé", `Médecin #${doctorId}`, body.canModify === true ? "Consultation + modification, 30 jours" : "Consultation, 30 jours");
      return Response.json({ message: "Accès accordé pour 30 jours. Vous pouvez le révoquer à tout moment." });
    }

    if (action === "updateConsentPermissions") {
      // Le patient ajuste une autorisation déjà accordée, sans la révoquer.
      if (role !== "patient") return fail("Accès réservé au patient.", 403);
      const id = asNumber(body.id);
      const [grant] = await db.select().from(careConsents).where(and(eq(careConsents.id, id), eq(careConsents.patientId, user.id))).limit(1);
      if (!grant || grant.status !== "accordé" || grant.revokedAt || grant.expiresAt <= new Date()) return fail("Autorisation introuvable ou inactive.");
      const canModify = body.canModify === undefined ? grant.canModify : body.canModify === true;
      const canViewDocuments = body.canViewDocuments === undefined ? grant.canViewDocuments : body.canViewDocuments === true;
      const [updated] = await db.update(careConsents).set({ canModify, canViewDocuments }).where(and(eq(careConsents.id, id), eq(careConsents.patientId, user.id), eq(careConsents.status, "accordé"), isNull(careConsents.revokedAt), gt(careConsents.expiresAt, new Date()))).returning({ id: careConsents.id });
      if (!updated) return fail("Autorisation inactive ou expirée.", 409);
      await writeAudit(user.id, "Permissions modifiées", `Consentement #${id}`, canModify ? "Modification autorisée" : "Modification retirée");
      return Response.json({ message: "Permissions mises à jour." });
    }

    if (action === "updateRecord") {
      // Modification d'une donnée médicale : consentement de modification exigé,
      // et traçabilité complète du professionnel qui l'a effectuée.
      if (!["doctor", "hospital"].includes(role)) return fail("Action réservée aux professionnels de santé.", 403);
      const id = asNumber(body.id);
      const [record] = await db.select().from(medicalRecords).where(eq(medicalRecords.id, id)).limit(1);
      if (!record) return fail("Compte rendu introuvable.", 404);
      const blocked = await requireModify(user, record.patientId);
      if (blocked) return fail(`Modification refusée : ${blocked.reason}`, 403);
      if (record.hospitalId !== await careHospitalId(user)) return fail("Ce compte rendu appartient à un autre établissement.", 403);

      const description = asText(body.description);
      const notes = asText(body.details);
      if (description.length < 3) return fail("Le contenu médical doit comporter au moins 3 caractères.");
      if (description.length > 4000 || notes.length > 4000) return fail("Contenu trop long (4 000 caractères maximum).");

      await db.update(medicalRecords).set({
        description,
        details: notes || record.details,
        updatedByUserId: user.id,
        updatedAt: new Date(),
        revision: record.revision + 1,
      }).where(eq(medicalRecords.id, id));

      const [patient] = await db.select().from(users).where(eq(users.id, record.patientId)).limit(1);
      await createNotifications({
        userId: record.patientId,
        title: "Une donnée de votre dossier a été modifiée",
        message: `Le compte rendu « ${record.title.slice(0, 80)} » a été mis à jour par un professionnel autorisé. La modification est tracée dans le journal d’audit.`,
        category: "dossier",
      });
      await writeAudit(user.id, "Compte rendu modifié", `Patient ${patient?.npi || record.patientId}`, `Compte rendu #${id} · révision ${record.revision + 1} · ${user.fullName}`);
      return Response.json({ message: "Modification enregistrée et tracée." });
    }

    if (action === "revokeConsent") {
      if (role !== "patient") return fail("Accès réservé au patient.", 403);
      const [grant] = await db.select().from(careConsents).where(and(eq(careConsents.id, asNumber(body.id)), eq(careConsents.patientId, user.id))).limit(1);
      if (!grant || grant.revokedAt) return fail("Autorisation introuvable ou déjà révoquée.");
      await db.update(careConsents).set({ revokedAt: new Date() })
        .where(and(eq(careConsents.patientId, user.id), eq(careConsents.id, grant.id), isNull(careConsents.revokedAt)));
      await writeAudit(user.id, "Consentement révoqué", `Autorisation #${grant.id}`, "Effet immédiat");
      return Response.json({ message: "Cette autorisation a été révoquée. D’autres autorisations actives peuvent continuer à donner accès." });
    }

    if (action === "privacyRequest") {
      if (role !== "patient") return fail("Accès réservé au patient.", 403);
      const type = asText(body.type), message = asText(body.message);
      if (!["accès", "rectification", "effacement", "opposition"].includes(type) || message.length < 10 || message.length > 1000) return fail("Précisez votre demande en 10 à 1 000 caractères.");
      await db.insert(privacyRequests).values({ patientId: user.id, type, message });
      await writeAudit(user.id, "Exercice d'un droit", type, "Demande transmise au responsable de traitement");
      return Response.json({ message: "Votre demande a été enregistrée pour examen par l'équipe de protection des données." });
    }

    if (action === "reviewPrivacyRequest") {
      if (role !== "admin") return fail("Accès réservé à l'administration.", 403);
      const nextStatus = asText(body.status) || "en cours";
      if (!["en cours", "traité", "refusé"].includes(nextStatus)) return fail("Statut de demande invalide.");
      const [item] = await db.select().from(privacyRequests).where(eq(privacyRequests.id, asNumber(body.id))).limit(1);
      if (!item) return fail("Demande introuvable.", 404);
      if (item.status === "traité" || item.status === "refusé") return fail("Demande déjà clôturée.");
      if (nextStatus === "en cours" && item.status !== "en attente") return fail("Demande déjà prise en charge.");
      await db.update(privacyRequests).set({ status: nextStatus, reviewedAt: new Date() }).where(eq(privacyRequests.id, item.id));
      await createNotifications({
        userId: item.patientId,
        title: nextStatus === "traité" ? "Demande de confidentialité traitée" : nextStatus === "refusé" ? "Demande de confidentialité refusée" : "Demande de confidentialité prise en charge",
        message: nextStatus === "traité"
          ? `Votre demande (${item.type}) a été traitée par l’équipe de protection des données.`
          : nextStatus === "refusé"
            ? `Votre demande (${item.type}) n’a pas pu être acceptée en l’état (obligations légales ou vérification requise).`
            : `Votre demande (${item.type}) est en cours d’examen par l’équipe de protection des données.`,
        category: "securite",
      });
      await writeAudit(user.id, nextStatus === "en cours" ? "Prise en charge d'un droit" : `Demande de droit : ${nextStatus}`, `Demande #${item.id}`, item.type);
      return Response.json({
        message: nextStatus === "en cours"
          ? "Demande prise en charge. Le traitement et la réponse au patient restent à finaliser."
          : `Demande marquée « ${nextStatus} » et patient notifié.`,
      });
    }

    if (action === "updateSetting") {
      if (role !== "admin") return fail("Accès réservé à l'administration.", 403);
      const key = asText(body.key);
      const value = asText(body.value);
      if (!["registrations_open", "appointment_reminders", "blood_donation_alerts", "support_email"].includes(key)) return fail("Paramètre inconnu.");
      if (key === "support_email" ? !value.includes("@") : !["true", "false"].includes(value)) return fail("Valeur invalide.");
      const updatedAt = new Date();
      await db.insert(platformSettings).values({ key, value, updatedAt }).onConflictDoUpdate({
        target: platformSettings.key,
        set: { value, updatedAt },
      });
      await writeAudit(user.id, "Modification des paramètres", key, value);
      return Response.json({ message: "Paramètre mis à jour." });
    }

    return fail("Action inconnue.");
  } catch (error) {
    console.error("Action error", error);
    const wrapped = error as { code?: unknown; constraint?: unknown; cause?: { code?: unknown; constraint?: unknown } };
    const databaseError = wrapped.cause?.code ? wrapped.cause : wrapped;
    if (databaseError.code === "23505" && databaseError.constraint === "appointment_active_doctor_slot_idx") return fail("Ce créneau est déjà réservé. Choisissez une autre heure.", 409);
    if (databaseError.code === "23505" && databaseError.constraint === "subscription_payment_pending_user_idx") {
      return fail("Une demande de paiement est déjà en attente de vérification.", 409);
    }
    const message = error instanceof Error && error.message.includes("unique") ? "Cette valeur est déjà utilisée." : "Une erreur est survenue. Réessayez.";
    return fail(message, 500);
  }
}
