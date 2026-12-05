"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { sessionHeaders } from "@/lib/session-client";

const SECRET_KEY = "sante_push_device_secret";
const DISMISSED_KEY = "sante_push_dismissed";

function bytesFromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

async function syncSubscription(subscription: PushSubscription) {
  const encoded = subscription.toJSON();
  const secret = localStorage.getItem(SECRET_KEY) || "";
  const response = await fetch("/api/push", {
    method: "POST",
    headers: sessionHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ ...encoded, secret }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Impossible d’activer les notifications.");
  if (result.secret) {
    try { localStorage.setItem(SECRET_KEY, result.secret); }
    catch {
      // Do not leave an unmanageable subscription registered if storage fails.
      await fetch("/api/push", { method: "DELETE", headers: sessionHeaders({ "Content-Type": "application/json" }), body: JSON.stringify({ endpoint: subscription.endpoint, secret: result.secret }) }).catch(() => {});
      await subscription.unsubscribe().catch(() => {});
      throw new Error("Activez le stockage du navigateur pour utiliser les notifications.");
    }
  }
}

export function PushNotificationControls({ banner = false }: { banner?: boolean }) {
  const [publicKey, setPublicKey] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [supported, setSupported] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [dismissed, setDismissed] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const sync = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    setPermission(Notification.permission);
    if (subscription && localStorage.getItem(SECRET_KEY)) {
      await syncSubscription(subscription);
      setSubscribed(true);
    } else {
      setSubscribed(false);
      if (subscription) setMessage("Réactivez les notifications pour réassocier cet appareil.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      const available = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!available) return;
      const response = await fetch("/api/push", { cache: "no-store" });
      const config = await response.json();
      if (cancelled || !config.enabled || !config.publicKey) return;
      setPublicKey(config.publicKey);
      setSupported(true);
      setDismissed(sessionStorage.getItem(DISMISSED_KEY) === "true");
      setInstalled(window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
      await sync();
    };
    void init().catch(() => {});
    const onSession = () => { void sync().catch(() => {}); };
    const onInstall = () => setInstalled(true);
    window.addEventListener("sante-session-changed", onSession);
    window.addEventListener("sante-push-changed", onSession);
    window.addEventListener("appinstalled", onInstall);
    return () => { cancelled = true; window.removeEventListener("sante-session-changed", onSession); window.removeEventListener("sante-push-changed", onSession); window.removeEventListener("appinstalled", onInstall); };
  }, [sync]);

  const enable = async () => {
    setBusy(true); setMessage("");
    try {
      // Browsers require permission to be requested directly from a user gesture.
      const choice = await Notification.requestPermission();
      setPermission(choice);
      if (choice !== "granted") { setMessage("Les notifications ne sont pas autorisées. Modifiez les réglages du navigateur si vous changez d’avis."); return; }
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (subscription && !localStorage.getItem(SECRET_KEY)) {
        // The browser still owns an endpoint, but its local device secret was
        // cleared. Revoke it locally before creating a fresh subscription.
        await subscription.unsubscribe();
        subscription = null;
      }
      if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytesFromBase64Url(publicKey) });
      await syncSubscription(subscription);
      setSubscribed(true);
      window.dispatchEvent(new Event("sante-push-changed"));
      setMessage("Notifications activées sur cet appareil.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Activation impossible sur cet appareil."); }
    finally { setBusy(false); }
  };

  const disable = async () => {
    setBusy(true); setMessage("");
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const response = await fetch("/api/push", { method: "DELETE", headers: sessionHeaders({ "Content-Type": "application/json" }), body: JSON.stringify({ endpoint: subscription.endpoint, secret: localStorage.getItem(SECRET_KEY) || "" }) });
        if (!response.ok) throw new Error("Impossible de désactiver les notifications sur le serveur. Réessayez connecté à Internet.");
        await subscription.unsubscribe();
      }
      localStorage.removeItem(SECRET_KEY);
      setSubscribed(false);
      window.dispatchEvent(new Event("sante-push-changed"));
      setMessage("Notifications désactivées sur cet appareil.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Désactivation impossible."); }
    finally { setBusy(false); }
  };

  if (!supported || (banner && (!installed || subscribed || dismissed || permission !== "default"))) return null;
  if (banner) return <aside className="push-consent" role="region" aria-label="Notifications">
    <div><strong>Recevoir les notifications ?</strong><p>Autorisez les annonces sur cet appareil. Après connexion, vous recevrez aussi des alertes personnelles discrètes, même déconnecté. Sur un appareil partagé, désactivez-les avant de le céder.</p>{message && <p role="status">{message}</p>}</div>
    <button type="button" className="btn btn-primary" disabled={busy} onClick={enable}>Autoriser</button>
    <button type="button" className="icon-button" aria-label="Plus tard" onClick={() => { sessionStorage.setItem(DISMISSED_KEY, "true"); setDismissed(true); }}><X size={18} /></button>
  </aside>;
  return <div className="push-control">
    <button type="button" className="btn btn-outline" disabled={busy || (!subscribed && permission === "denied")} onClick={subscribed ? disable : enable}>
      <Bell size={16} />{subscribed ? "Désactiver les notifications" : "Activer les notifications"}
    </button>
    {permission === "denied" && <p className="push-hint">Les notifications sont bloquées dans les réglages du navigateur.</p>}
    {message && <p className="push-hint" role="status">{message}</p>}
  </div>;
}
