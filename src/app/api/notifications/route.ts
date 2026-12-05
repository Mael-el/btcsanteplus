import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export async function GET() {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Connexion requise." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const items = await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(100);
  return Response.json({ notifications: items }, { headers: { "Cache-Control": "private, no-store" } });
}
