"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import { PushNotificationControls } from "@/components/push-notifications";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type PwaContextValue = {
  prompt: InstallPromptEvent | null;
  ios: boolean;
  installed: boolean;
  install: () => Promise<void>;
};

const PwaContext = createContext<PwaContextValue | null>(null);

export function PwaProvider({ children }: { children: ReactNode }) {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Installation can still be offered by the browser if registration fails.
      });
    }
    const standalone = window.matchMedia("(display-mode: standalone)");
    const updateInstalled = () => setInstalled(standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => { setPrompt(null); setInstalled(true); };
    const frame = requestAnimationFrame(() => {
      setIos(/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
      updateInstalled();
    });
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    standalone.addEventListener("change", updateInstalled);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      standalone.removeEventListener("change", updateInstalled);
    };
  }, []);

  const install = async () => {
    if (!prompt) return;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } finally {
      setPrompt(null);
    }
  };

  return <PwaContext.Provider value={{ prompt, ios, installed, install }}>{children}<PushNotificationControls banner /></PwaContext.Provider>;
}

export function InstallAppButton() {
  const pwa = useContext(PwaContext);
  const [showInstructions, setShowInstructions] = useState(false);
  if (!pwa || pwa.installed || (!pwa.prompt && !pwa.ios)) return null;
  return (
    <div className="pwa-install">
      <button type="button" className="btn btn-outline btn-classic-lg pwa-install-button" onClick={() => {
        if (pwa.prompt) void pwa.install().catch(() => {});
        else setShowInstructions((visible) => !visible);
      }} aria-expanded={pwa.ios && !pwa.prompt ? showInstructions : undefined}>
        <Download size={16} /> Installer l’application
      </button>
      {showInstructions && <p className="pwa-install-hint">Sur iPhone ou iPad, ouvrez cette page dans Safari, touchez Partager puis « Sur l’écran d’accueil ».</p>}
    </div>
  );
}
