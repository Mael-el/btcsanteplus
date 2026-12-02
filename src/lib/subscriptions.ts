import { and, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { professionalTrials, subscriptionPayments } from "@/db/schema";

export async function getProfessionalSubscription(userId: number) {
  const [trial, [payment]] = await Promise.all([
    db.select({ startedAt: professionalTrials.startedAt, validUntil: professionalTrials.validUntil })
      .from(professionalTrials)
      .where(eq(professionalTrials.userId, userId))
      .limit(1),
    db.select({ validUntil: subscriptionPayments.validUntil })
      .from(subscriptionPayments)
      .where(and(
        eq(subscriptionPayments.userId, userId),
        eq(subscriptionPayments.status, "validé"),
        gt(subscriptionPayments.validUntil, new Date()),
      ))
      .orderBy(desc(subscriptionPayments.validUntil))
      .limit(1),
  ]);
  const trialUntil = trial[0]?.validUntil || null;
  const paymentUntil = payment?.validUntil || null;
  const validUntil = [trialUntil, paymentUntil]
    .filter((value): value is Date => value instanceof Date && value > new Date())
    .sort((a, b) => b.getTime() - a.getTime())[0] || null;
  return {
    active: validUntil !== null,
    isTrial: Boolean(validUntil && trialUntil && validUntil.getTime() === trialUntil.getTime() && (!paymentUntil || trialUntil > paymentUntil)),
    startedAt: trial[0]?.startedAt || null,
    validUntil,
  };
}

export async function hasActiveSubscription(userId: number) {
  return (await getProfessionalSubscription(userId)).active;
}
