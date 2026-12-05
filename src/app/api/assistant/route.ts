import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { assessSymptoms, clinicalSuggestions } from "@/lib/clinical";
import { sameOrigin, withinRateLimit } from "@/lib/security";
import { hasActiveSubscription } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Origine non autorisée." }, { status: 403 });
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Connexion requise." }, { status: 401 });
  if (!["patient", "doctor", "hospital", "admin"].includes(user.role)) return Response.json({ error: "Accès non autorisé pour ce compte." }, { status: 403 });
  if (["doctor", "hospital"].includes(user.role) && !(await hasActiveSubscription(user.id))) return Response.json({ error: "Un abonnement professionnel actif est requis.", code: "SUBSCRIPTION_REQUIRED" }, { status: 402 });
  if (!(await withinRateLimit(request, "assistant", 20, 3600, String(user.id)))) return Response.json({ error: "Limite d'utilisation atteinte. Réessayez plus tard." }, { status: 429 });
  const body = await request.json().catch(() => ({}));
  const symptoms = String(body.symptoms || "").trim();
  if (symptoms.length < 10 || symptoms.length > 1500) return Response.json({ error: "Décrivez vos symptômes en 10 à 1 500 caractères." }, { status: 400 });
  const assessment = assessSymptoms(symptoms);
  let aiAdvice: string | null = null;
  const apiKey = process.env.GEMINI_API_KEY;
  if (body.aiConsent === true && apiKey && assessment.level !== "urgence") {
    try {
      const instruction = user.role === "doctor"
        ? "Tu es un outil d'aide clinique en français pour un médecin au Bénin. Fournis seulement 3 points de vigilance et questions à vérifier, sans diagnostic certain, sans prescription, sans inventer de faits. En urgence, recommande les secours. Ne reproduis aucune donnée personnelle."
        : "Tu es un outil d'orientation santé en français au Bénin. Réponds en 3 phrases prudentes sans diagnostic ni prescription; suggère un professionnel, et le SAMU 112 en cas de danger. Ne reproduis aucune donnée personnelle.";
      const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instruction }] },
          contents: [{ role: "user", parts: [{ text: symptoms }] }],
          generationConfig: { maxOutputTokens: 280 },
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        console.error("Gemini assistant request failed", { status: response.status });
      } else {
        const result = await response.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        aiAdvice = result.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join(" ").trim().slice(0, 1500) || null;
        if (!aiAdvice) console.error("Gemini assistant returned no text candidate");
      }
    } catch (error) {
      console.error("Gemini assistant request failed", error instanceof Error ? error.name : "Unknown error");
    }
  }
  const reply = assessment.level === "urgence"
    ? `${assessment.summary} ${assessment.recommendations.join(" ")}`
    : aiAdvice || `${assessment.summary} ${assessment.recommendations.join(" ")}`;
  const notice = body.aiConsent === true && assessment.level !== "urgence" && !aiAdvice
    ? apiKey ? "Gemini est indisponible pour le moment ; cette réponse provient de l’analyse locale." : "La clé Gemini n’est pas configurée ; cette réponse provient de l’analyse locale."
    : undefined;
  await db.insert(auditLogs).values({ userId: user.id, action: "Utilisation de l'assistant", resource: "Orientation santé", details: aiAdvice ? "Gemini utilisé avec accord explicite ; symptômes non journalisés" : "Orientation locale ; symptômes non journalisés" });
  return Response.json({ reply, notice, assessment, suggestions: user.role === "doctor" ? clinicalSuggestions(symptoms) : undefined, aiAdvice, mode: aiAdvice ? "ai" : "local", disclaimer: "Orientation indicative sans diagnostic. En cas d'urgence, appelez le SAMU au 112." }, { headers: { "Cache-Control": "private, no-store" } });
}
