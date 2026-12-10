import { and, asc, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { alias } from "drizzle-orm/pg-core";
import { accessRequests, appointments, auditLogs, bloodDonations, bloodStocks, careConsents, doctors, hospitalAdmissions, healthFacilityListings, hospitalServices, hospitals, medicalDocuments, medicalRecords, notifications, payments, pharmacies, platformSettings, professionalTrials, prescriptions, privacyRequests, purchaseOrders, stockItems, subscriptionPayments, users } from "@/db/schema";
import { getSessionUser, publicUser } from "@/lib/auth";
import { getProfessionalSubscription } from "@/lib/subscriptions";
import { careHospitalId } from "@/lib/consents";
import { isLimitedProfessional } from "@/lib/professional-roles";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const current = await getSessionUser();
    if (!current) return Response.json({ error: "Connexion requise.", code: "AUTH_REQUIRED" }, { status: 401, headers: { "Cache-Control": "no-store" } });
    const role = current.role;
    if (role === "secretary") {
      if (!current.hospitalId) return Response.json({ error: "Aucun établissement rattaché à ce compte." }, { status: 403 });
      const patient = alias(users, "agenda_patient"), doctorUser = alias(users, "agenda_doctor");
      const [hospital, agenda, ownNotifications, admitted] = await Promise.all([
        db.select({ name: hospitals.name, isActive: hospitals.isActive }).from(hospitals).where(eq(hospitals.id, current.hospitalId)).limit(1),
        db.select({ id: appointments.id, scheduledAt: appointments.scheduledAt, status: appointments.status, patientName: patient.fullName, npi: patient.npi, doctorName: doctorUser.fullName }).from(appointments).innerJoin(patient, eq(patient.id, appointments.patientId)).innerJoin(doctors, eq(doctors.id, appointments.doctorId)).innerJoin(doctorUser, eq(doctorUser.id, doctors.userId)).where(and(eq(appointments.hospitalId, current.hospitalId), eq(doctors.hospitalId, current.hospitalId), gt(appointments.scheduledAt, new Date(Date.now() - 24 * 60 * 60 * 1000)))).orderBy(asc(appointments.scheduledAt), asc(appointments.id)).limit(200),
        db.select().from(notifications).where(eq(notifications.userId, current.id)).orderBy(desc(notifications.createdAt)).limit(100),
        db.select({ id: hospitalAdmissions.id, patientId: users.id, patientName: users.fullName, npi: users.npi, admittedAt: hospitalAdmissions.admittedAt })
          .from(hospitalAdmissions).innerJoin(users, eq(users.id, hospitalAdmissions.patientId)).innerJoin(careConsents, eq(careConsents.id, hospitalAdmissions.consentId))
          .where(and(eq(hospitalAdmissions.hospitalId, current.hospitalId), isNull(hospitalAdmissions.endedAt), eq(careConsents.hospitalId, current.hospitalId), eq(careConsents.patientId, users.id), isNull(careConsents.doctorId), eq(careConsents.status, "accordé"), eq(careConsents.canView, true), isNull(careConsents.revokedAt), gt(careConsents.expiresAt, new Date()), eq(users.isActive, true), eq(users.mustChangePassword, false)))
          .orderBy(desc(hospitalAdmissions.admittedAt)).limit(200),
      ]);
      if (!hospital[0]?.isActive) return Response.json({ error: "Établissement rattaché indisponible." }, { status: 403, headers: { "Cache-Control": "no-store" } });
      return Response.json({ serverTime: new Date().toISOString(), user: publicUser(current), secretaryHospital: hospital[0].name, secretaryAppointments: agenda, admissions: admitted, notifications: ownNotifications }, { headers: { "Cache-Control": "private, no-store" } });
    }
    if (role === "nurse" && current.hospitalId && current.careAccessVerified) {
      const hospitalId = await careHospitalId(current);
      if (!hospitalId) return Response.json({ error: "Établissement rattaché indisponible." }, { status: 403 });
      const [hospital, admitted, ownNotifications] = await Promise.all([
        db.select({ name: hospitals.name }).from(hospitals).where(eq(hospitals.id, hospitalId)).limit(1),
        db.select({ id: hospitalAdmissions.id, patientId: users.id, patientName: users.fullName, npi: users.npi, admittedAt: hospitalAdmissions.admittedAt })
          .from(hospitalAdmissions).innerJoin(users, eq(users.id, hospitalAdmissions.patientId)).innerJoin(careConsents, eq(careConsents.id, hospitalAdmissions.consentId))
          .where(and(eq(hospitalAdmissions.hospitalId, hospitalId), isNull(hospitalAdmissions.endedAt), eq(careConsents.hospitalId, hospitalId), eq(careConsents.patientId, users.id), isNull(careConsents.doctorId), eq(careConsents.status, "accordé"), eq(careConsents.canView, true), isNull(careConsents.revokedAt), gt(careConsents.expiresAt, new Date()), eq(users.isActive, true), eq(users.mustChangePassword, false)))
          .orderBy(desc(hospitalAdmissions.admittedAt)).limit(200),
        db.select().from(notifications).where(eq(notifications.userId, current.id)).orderBy(desc(notifications.createdAt)).limit(100),
      ]);
      return Response.json({ serverTime: new Date().toISOString(), user: publicUser(current), secretaryHospital: hospital[0]?.name, admissions: admitted, notifications: ownNotifications }, { headers: { "Cache-Control": "private, no-store" } });
    }
    if (isLimitedProfessional(role)) {
      // Never execute the general dashboard queries for restricted roles: its
      // final branches are intended for administrators.
      const ownNotifications = await db.select().from(notifications).where(eq(notifications.userId, current.id)).orderBy(desc(notifications.createdAt)).limit(100);
      return Response.json({ serverTime: new Date().toISOString(), user: publicUser(current), notifications: ownNotifications }, { headers: { "Cache-Control": "private, no-store" } });
    }
    if (!["patient", "doctor", "hospital", "admin"].includes(role)) return Response.json({ error: "Rôle non autorisé." }, { status: 403 });
    const professionalSubscription = ["doctor", "hospital"].includes(role) ? await getProfessionalSubscription(current.id) : null;
    if (professionalSubscription && !professionalSubscription.active) {
      return Response.json({ error: "Un abonnement professionnel actif est requis.", code: "SUBSCRIPTION_REQUIRED" }, { status: 402, headers: { "Cache-Control": "no-store" } });
    }
    const ownDoctor = role === "doctor" ? (await db.select().from(doctors).where(eq(doctors.userId, current.id)).limit(1))[0] : null;
    const verifiedHospitalId = ["doctor", "hospital"].includes(role) ? await careHospitalId(current) : null;
    if (["doctor", "hospital"].includes(role) && !verifiedHospitalId) return Response.json({ error: "Établissement rattaché indisponible." }, { status: 403 });
    const ownHospitalId = verifiedHospitalId || -1;
    const grantWhere = role === "patient" ? eq(careConsents.patientId, current.id) : role === "doctor" ? eq(careConsents.doctorId, ownDoctor?.id || -1) : role === "hospital" ? and(eq(careConsents.hospitalId, ownHospitalId), isNull(careConsents.doctorId)) : undefined;
    let grants = grantWhere ? await db.select().from(careConsents).where(grantWhere).orderBy(desc(careConsents.createdAt)).limit(300) : [];
    if (["doctor", "hospital"].includes(role) && verifiedHospitalId) {
      const admissionGrants = await db.select({ grant: careConsents }).from(hospitalAdmissions).innerJoin(careConsents, eq(careConsents.id, hospitalAdmissions.consentId)).innerJoin(users, eq(users.id, hospitalAdmissions.patientId))
        .where(and(eq(hospitalAdmissions.hospitalId, verifiedHospitalId), isNull(hospitalAdmissions.endedAt), eq(users.role, "patient"), eq(users.isActive, true), eq(users.mustChangePassword, false), eq(careConsents.hospitalId, verifiedHospitalId), eq(careConsents.patientId, hospitalAdmissions.patientId), isNull(careConsents.doctorId), eq(careConsents.status, "accordé"), eq(careConsents.canView, true), isNull(careConsents.revokedAt), gt(careConsents.expiresAt, new Date()))).limit(300);
      const admitted = admissionGrants.map((entry) => entry.grant);
      const admittedIds = new Set(admitted.map((grant) => grant.patientId));
      grants = role === "doctor" ? [...grants.filter((grant) => admittedIds.has(grant.patientId)), ...admitted] : admitted;
    }
    const validGrants = grants.filter((item) => item.status === "accordé" && !item.revokedAt && item.expiresAt > new Date() && item.canView && (role === "patient" || item.hospitalId === ownHospitalId));
    const grantedIds = [...new Set(validGrants.map((item) => item.patientId))];
    const documentGrantedIds = [...new Set(validGrants.filter((item) => item.canViewDocuments).map((item) => item.patientId))];
    const [allHospitals, allPharmacies, allHealthFacilities, allDoctorsJoined, allAppointments, allUsers, allRecords, allPrescriptions, allPayments, allNotifications, allDonations, allStocks, allServices, allRequests, allAudit, allOrders, allBloodStocks, allDocuments, allSettings, allPrivacyRequests, allSubscriptionPayments, allProfessionalTrials, allProfessionalAccounts] = await Promise.all([
      db.select().from(hospitals).limit(1000),
      db.select().from(pharmacies).limit(1000),
      db.select({
        id: healthFacilityListings.id,
        sourceId: healthFacilityListings.sourceId,
        name: healthFacilityListings.name,
        kind: healthFacilityListings.kind,
        category: healthFacilityListings.category,
        city: healthFacilityListings.city,
        locality: healthFacilityListings.locality,
        address: healthFacilityListings.address,
        phone: healthFacilityListings.phone,
        openingHours: healthFacilityListings.openingHours,
        latitude: healthFacilityListings.latitude,
        longitude: healthFacilityListings.longitude,
        sourceName: healthFacilityListings.sourceName,
        sourceUrl: healthFacilityListings.sourceUrl,
        sourceLicense: healthFacilityListings.sourceLicense,
        sourceSnapshotDate: healthFacilityListings.sourceSnapshotDate,
      }).from(healthFacilityListings).orderBy(asc(healthFacilityListings.locality), asc(healthFacilityListings.name)).limit(5000),
      db.select({ doctor: doctors, doctorUser: users }).from(doctors).innerJoin(users, eq(doctors.userId, users.id)).limit(1000),
      role === "patient" ? db.select().from(appointments).where(eq(appointments.patientId, current.id)).orderBy(desc(appointments.scheduledAt)).limit(200) : role === "doctor" ? db.select().from(appointments).where(and(eq(appointments.doctorId, ownDoctor?.id || -1), eq(appointments.hospitalId, ownHospitalId))).orderBy(desc(appointments.scheduledAt)).limit(200) : role === "hospital" ? db.select().from(appointments).where(eq(appointments.hospitalId, ownHospitalId)).orderBy(desc(appointments.scheduledAt)).limit(300) : db.select().from(appointments).orderBy(desc(appointments.scheduledAt)).limit(500),
      role === "patient" ? db.select().from(users).where(eq(users.id, current.id)) : role === "admin" ? db.select().from(users).orderBy(desc(users.createdAt)).limit(500) : grantedIds.length ? db.select().from(users).where(and(eq(users.role, "patient"), inArray(users.id, grantedIds))).limit(300) : Promise.resolve([]),
      role === "patient" ? db.select().from(medicalRecords).where(eq(medicalRecords.patientId, current.id)).orderBy(desc(medicalRecords.recordedAt)).limit(300) : role === "hospital" && grantedIds.length ? db.select().from(medicalRecords).where(and(eq(medicalRecords.hospitalId, ownHospitalId), inArray(medicalRecords.patientId, grantedIds))).orderBy(desc(medicalRecords.recordedAt)).limit(300) : Promise.resolve([]),
      role === "patient" ? db.select().from(prescriptions).where(eq(prescriptions.patientId, current.id)).orderBy(desc(prescriptions.createdAt)).limit(200) : role === "doctor" && ownDoctor && grantedIds.length ? db.select().from(prescriptions).where(and(eq(prescriptions.doctorId, ownDoctor.id), eq(prescriptions.hospitalId, ownHospitalId), inArray(prescriptions.patientId, grantedIds))).orderBy(desc(prescriptions.createdAt)).limit(200) : role === "hospital" && grantedIds.length ? db.select().from(prescriptions).where(and(eq(prescriptions.hospitalId, ownHospitalId), inArray(prescriptions.patientId, grantedIds))).orderBy(desc(prescriptions.createdAt)).limit(200) : Promise.resolve([]),
      role === "patient" ? db.select().from(payments).where(eq(payments.patientId, current.id)).orderBy(desc(payments.createdAt)).limit(200) : role === "hospital" ? db.select().from(payments).where(eq(payments.hospitalId, ownHospitalId)).orderBy(desc(payments.createdAt)).limit(300) : role === "admin" ? db.select().from(payments).orderBy(desc(payments.createdAt)).limit(500) : Promise.resolve([]),
      db.select().from(notifications).where(eq(notifications.userId, current.id)).orderBy(desc(notifications.createdAt)).limit(100),
      role === "patient" ? db.select().from(bloodDonations).where(eq(bloodDonations.patientId, current.id)).limit(100) : role === "hospital" ? db.select().from(bloodDonations).where(eq(bloodDonations.hospitalId, ownHospitalId)).limit(200) : role === "admin" ? db.select().from(bloodDonations).limit(300) : Promise.resolve([]),
      role === "hospital" ? db.select().from(stockItems).where(eq(stockItems.hospitalId, ownHospitalId)).limit(500) : role === "admin" ? db.select().from(stockItems).limit(500) : Promise.resolve([]),
      role === "hospital" ? db.select().from(hospitalServices).where(eq(hospitalServices.hospitalId, ownHospitalId)).limit(200) : role === "admin" ? db.select().from(hospitalServices).limit(500) : Promise.resolve([]),
      role === "admin" ? db.select().from(accessRequests).orderBy(desc(accessRequests.createdAt)).limit(300) : Promise.resolve([]),
      role === "admin" ? db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(300) : db.select().from(auditLogs).where(eq(auditLogs.userId, current.id)).orderBy(desc(auditLogs.createdAt)).limit(100),
      role === "hospital" ? db.select().from(purchaseOrders).where(eq(purchaseOrders.hospitalId, ownHospitalId)).limit(300) : role === "admin" ? db.select().from(purchaseOrders).limit(300) : Promise.resolve([]),
      role === "hospital" ? db.select().from(bloodStocks).where(eq(bloodStocks.hospitalId, ownHospitalId)).limit(100) : role === "admin" ? db.select().from(bloodStocks).limit(300) : Promise.resolve([]),
      role === "patient" ? db.select({ id: medicalDocuments.id, patientId: medicalDocuments.patientId, doctorId: medicalDocuments.doctorId, title: medicalDocuments.title, category: medicalDocuments.category, fileName: medicalDocuments.fileName, mimeType: medicalDocuments.mimeType, createdAt: medicalDocuments.createdAt }).from(medicalDocuments).where(eq(medicalDocuments.patientId, current.id)).limit(200) : ["doctor", "hospital"].includes(role) && documentGrantedIds.length ? db.select({ id: medicalDocuments.id, patientId: medicalDocuments.patientId, doctorId: medicalDocuments.doctorId, title: medicalDocuments.title, category: medicalDocuments.category, fileName: medicalDocuments.fileName, mimeType: medicalDocuments.mimeType, createdAt: medicalDocuments.createdAt }).from(medicalDocuments).where(and(eq(medicalDocuments.hospitalId, ownHospitalId), inArray(medicalDocuments.patientId, documentGrantedIds))).limit(200) : Promise.resolve([]),
      role === "admin" ? db.select().from(platformSettings) : Promise.resolve([]),
      role === "patient" ? db.select().from(privacyRequests).where(eq(privacyRequests.patientId, current.id)).limit(100) : role === "admin" ? db.select().from(privacyRequests).orderBy(desc(privacyRequests.createdAt)).limit(200) : Promise.resolve([]),
      role === "admin" ? db.select().from(subscriptionPayments).orderBy(desc(subscriptionPayments.createdAt)) : ["doctor", "hospital"].includes(role) ? db.select().from(subscriptionPayments).where(eq(subscriptionPayments.userId, current.id)).orderBy(desc(subscriptionPayments.createdAt)).limit(50) : Promise.resolve([]),
      role === "admin" ? db.select().from(professionalTrials).orderBy(desc(professionalTrials.startedAt)) : ["doctor", "hospital"].includes(role) ? db.select().from(professionalTrials).where(eq(professionalTrials.userId, current.id)).limit(1) : Promise.resolve([]),
      role === "admin" ? db.select({ id: users.id, fullName: users.fullName, email: users.email, role: users.role, isActive: users.isActive, createdAt: users.createdAt }).from(users).where(inArray(users.role, ["doctor", "hospital"])).orderBy(desc(users.createdAt)) : Promise.resolve([]),
    ]);
    const doctorViews = allDoctorsJoined.filter(({ doctor }) => role !== "hospital" || doctor.hospitalId === ownHospitalId).map(({ doctor, doctorUser }) => ({ ...doctor, name: doctorUser.fullName, email: doctorUser.email, phone: doctorUser.phone, hospitalName: allHospitals.find((hospital) => hospital.id === doctor.hospitalId)?.shortName || "" }));
    const visibleUsers = allUsers.map((user) => role === "admin" ? { ...publicUser(user), bloodGroup: null, birthDate: null } : publicUser(user));
    // Demandes d'accès reçues, avec l'identité du demandeur : le patient doit
    // savoir qui demande, et pour quel motif, avant de décider.
    const consentRequests = role === "patient"
      ? grants.map((grant) => {
          const doctor = grant.doctorId ? doctorViews.find((item) => item.id === grant.doctorId) : null;
          const hospital = allHospitals.find((item) => item.id === grant.hospitalId);
          return {
            id: grant.id, status: grant.status, purpose: grant.purpose, message: grant.requestMessage,
            createdAt: grant.createdAt, requestedAt: grant.requestedAt, decidedAt: grant.decidedAt,
            expiresAt: grant.expiresAt, revokedAt: grant.revokedAt,
            canView: grant.canView, canModify: grant.canModify, canViewDocuments: grant.canViewDocuments,
            doctorId: grant.doctorId, hospitalId: grant.hospitalId,
            requesterName: doctor?.name || hospital?.shortName || hospital?.name || "Professionnel de santé",
            requesterRole: doctor ? "Médecin" : "Établissement",
            requesterSpecialty: doctor?.specialty || null,
          };
        })
      : [];
    return Response.json({ serverTime: new Date().toISOString(), user: publicUser(current), hospitals: allHospitals, pharmacies: allPharmacies, healthFacilities: allHealthFacilities, doctors: doctorViews, users: visibleUsers, consentRequests, appointments: role === "admin" ? allAppointments.map((appointment) => ({ ...appointment, reason: "", type: "Rendez-vous" })) : ["doctor", "hospital"].includes(role) ? allAppointments.map((appointment) => grantedIds.includes(appointment.patientId) ? appointment : { ...appointment, reason: "", type: "Rendez-vous" }) : allAppointments, records: allRecords, prescriptions: allPrescriptions, payments: role === "admin" ? allPayments.map((payment) => ({ ...payment, title: "Paiement" })) : role === "hospital" ? allPayments.map((payment) => grantedIds.includes(payment.patientId) ? payment : { ...payment, title: "Paiement" }) : allPayments, subscriptionPayments: allSubscriptionPayments, professionalAccounts: allProfessionalAccounts, professionalTrials: allProfessionalTrials, professionalSubscription, notifications: allNotifications, donations: allDonations, stocks: allStocks, services: allServices, requests: allRequests, audit: role === "admin" ? allAudit.map((entry) => ({ ...entry, details: null })) : allAudit, orders: allOrders, bloodStocks: allBloodStocks, documents: allDocuments, settings: allSettings, consents: role === "patient" ? grants : [], privacyRequests: allPrivacyRequests }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { console.error("Bootstrap error", error); return Response.json({ error: "Impossible de charger les données." }, { status: 500 }); }
}
