import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { sameOrigin, withinRateLimit } from "@/lib/security";
import { validPushEndpoint, validPushKey } from "@/lib/push-validation";

export const dynamic = "force-dynamic";
const digest = (secret: string) => createHash("sha256").update(secret).digest("hex");
const secretMatches = (secret: string, stored: string) => {
  if (!/^[A-Za-z0-9_-]{43}$/.test(secret)) return false;
  return timingSafeEqual(Buffer.from(digest(secret), "hex"), Buffer.from(stored, "hex"));
};

export async function GET() {
  const key = process.env["NEXT_PUBLIC_" + "VAPID_PUBLIC_KEY"] || "";
  const enabled = !!process.env.VAPID_PRIVATE_KEY && !!process.env.VAPID_SUBJECT && validPushKey(key, 65);
  return Response.json({ enabled, publicKey: enabled ? key : null }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Origine non autorisée." }, { status: 403 });
  try {
    if (!(await withinRateLimit(request, "push-subscribe", 120, 3600))) return Response.json({ error: "Trop de demandes. Réessayez plus tard." }, { status: 429 });
    const body = await request.json().catch(() => ({}));
    const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
    const p256dh = typeof body.keys?.p256dh === "string" ? body.keys.p256dh : "";
    const auth = typeof body.keys?.auth === "string" ? body.keys.auth : "";
    const secret = typeof body.secret === "string" ? body.secret : "";
    if (!validPushEndpoint(endpoint) || !validPushKey(p256dh, 65) || !validPushKey(auth, 16)) return Response.json({ error: "Abonnement invalide." }, { status: 400 });
    const [existing] = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint)).limit(1);
    const user = await getSessionUser();
    if (existing) {
      if (!secretMatches(secret, existing.deviceSecretHash)) return Response.json({ error: "Impossible de vérifier cet appareil. Désactivez puis réactivez les notifications." }, { status: 403 });
      await db.update(pushSubscriptions).set({ p256dh, auth, updatedAt: new Date(), ...(user ? { userId: user.id } : {}) }).where(eq(pushSubscriptions.id, existing.id));
      return Response.json({ ok: true, linked: !!user }, { headers: { "Cache-Control": "no-store" } });
    }
    const deviceSecret = randomBytes(32).toString("base64url");
    await db.insert(pushSubscriptions).values({ endpoint, p256dh, auth, deviceSecretHash: digest(deviceSecret), userId: user?.id ?? null });
    return Response.json({ ok: true, secret: deviceSecret, linked: !!user }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Échec de l’inscription push", error instanceof Error ? error.name : "error");
    return Response.json({ error: "Notifications indisponibles pour le moment." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Origine non autorisée." }, { status: 403 });
  try {
    if (!(await withinRateLimit(request, "push-unsubscribe", 30, 3600))) return Response.json({ error: "Trop de demandes." }, { status: 429 });
    const body = await request.json().catch(() => ({}));
    const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
    const secret = typeof body.secret === "string" ? body.secret : "";
    if (!validPushEndpoint(endpoint)) return Response.json({ error: "Abonnement invalide." }, { status: 400 });
    const [existing] = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint)).limit(1);
    if (existing && !secretMatches(secret, existing.deviceSecretHash)) return Response.json({ error: "Appareil non reconnu." }, { status: 403 });
    if (existing) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, existing.id));
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "Notifications indisponibles." }, { status: 503 }); }
}
