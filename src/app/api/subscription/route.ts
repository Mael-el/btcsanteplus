import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { subscriptionPayments } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { getProfessionalSubscription } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";
export async function GET() {
  const user = await getSessionUser();
  const headers = { "Cache-Control": "private, no-store" };
  if (!user) return Response.json({ error: "Connexion requise." }, { status: 401, headers });
  if (!["doctor", "hospital"].includes(user.role)) return Response.json({ role: user.role, history: [] }, { headers });
  const [history, subscription] = await Promise.all([
    db.select().from(subscriptionPayments).where(eq(subscriptionPayments.userId, user.id)).orderBy(desc(subscriptionPayments.createdAt)).limit(10),
    getProfessionalSubscription(user.id),
  ]);
  return Response.json({ role: user.role, history, subscription }, { headers });
}
