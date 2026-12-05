import * as webpush from "web-push";
import { after } from "next/server";
import { eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { notifications, pushSubscriptions } from "@/db/schema";

function configurePush() {
  const publicKey = process.env["NEXT_PUBLIC_" + "VAPID_PUBLIC_KEY"];
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject || !/^(mailto:|https:\/\/)/.test(subject)) return false;
  try { webpush.setVapidDetails(subject, publicKey, privateKey); return true; }
  catch { console.error("Configuration des notifications push invalide."); return false; }
}

// The payload never contains a patient name, account identifier or medical
// information: notifications may appear on a shared or locked screen.
async function deliver(subscriptions: (typeof pushSubscriptions.$inferSelect)[], payload: { title?: string; body: string; public?: boolean }) {
  if (!configurePush()) return;
  for (let i = 0; i < subscriptions.length; i += 20) {
    await Promise.all(subscriptions.slice(i, i + 20).map(async (subscription) => {
      try {
        await webpush.sendNotification({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } }, JSON.stringify(payload), { TTL: 86400, timeout: 5000 });
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, subscription.id));
        else console.error("Échec de notification push", status || "transport");
      }
    }));
  }
}

export async function sendUserPush(userIds: number[]) {
  if (!userIds.length || !configurePush()) return;
  try {
    const subscriptions = await db.select().from(pushSubscriptions).where(inArray(pushSubscriptions.userId, [...new Set(userIds)]));
    await deliver(subscriptions, { body: "Vous avez une nouvelle notification. Connectez-vous pour la consulter." });
  } catch { console.error("Impossible de transmettre les notifications push."); }
}

/** Save in-app notifications even when Web Push is not configured or fails. */
export async function createNotifications(values: typeof notifications.$inferInsert | (typeof notifications.$inferInsert)[]) {
  const items = Array.isArray(values) ? values : [values];
  if (!items.length) return;
  await db.insert(notifications).values(items);
  const userIds = items.map((item) => item.userId);
  after(() => sendUserPush(userIds));
}

/** Only unassociated devices: account holders receive the normal user push. */
export async function sendPublicPush(title: string, message: string) {
  if (!configurePush()) return;
  try {
    const subscriptions = await db.select().from(pushSubscriptions).where(isNull(pushSubscriptions.userId));
    await deliver(subscriptions, { title, body: message, public: true });
  } catch { console.error("Impossible de transmettre l’annonce push."); }
}
