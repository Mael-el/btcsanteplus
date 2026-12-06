import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { passwordResets, users } from "@/db/schema";

/** Alphabet sans caractères ambigus (pas de I, O, 0, 1). */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const RESET_TTL_MINUTES = 30;

export const resetDigest = (code: string) => createHash("sha256").update(code.trim().toUpperCase()).digest("hex");

export function generateResetCode() {
  const bytes = randomBytes(12);
  let raw = "";
  for (const byte of bytes) raw += ALPHABET[byte % ALPHABET.length];
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

/** Invalide les codes précédents et émet un code à usage unique, valable 30 minutes. */
export async function issueResetCode(userId: number, requestedVia: "auto" | "admin" = "auto") {
  const code = generateResetCode();
  const expiresAt = new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000);
  await db.transaction(async (tx) => {
    // Sérialiser émission et utilisation pour ce compte.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    await tx.update(passwordResets).set({ usedAt: new Date() })
      .where(and(eq(passwordResets.userId, userId), isNull(passwordResets.usedAt)));
    await tx.insert(passwordResets).values({ userId, tokenHash: resetDigest(code), requestedVia, expiresAt });
  });
  return { code, expiresAt };
}
