"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Révélations au défilement, communes à toutes les pages.
 *
 * Le principe reprend l'accueil : les blocs marqués `data-rise` apparaissent
 * quand ils entrent dans la fenêtre, avec un léger décalage en cascade pour
 * rendre les grilles et listes plus vivantes. Le contenu reste visible si
 * JavaScript est absent, si `IntersectionObserver` n'existe pas ou si la
 * personne a demandé la réduction des animations : la classe `js-motion`, qui
 * porte le masquage CSS, n'est posée qu'après le montage.
 *
 * Les pages connectées restent lisibles : seuls les blocs non critiques sont
 * marqués, jamais une alerte, un champ en cours de saisie ni un tableau que le
 * personnel soignant doit lire sans délai.
 */
export function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    const canAnimate = !reduced.matches && "IntersectionObserver" in window;

    let observer: IntersectionObserver | null = null;
    let mutationTimer = 0;
    let frame = 0;

    const revealAll = () => {
      document.querySelectorAll<HTMLElement>("[data-rise]").forEach((node) => {
        node.style.removeProperty("--reveal-delay");
        node.classList.add("is-revealed");
      });
    };

    if (!canAnimate) {
      revealAll();
      return;
    }

    root.classList.add("js-motion");
    observer = new IntersectionObserver(
      (entries) => {
        let batchIndex = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          if (!el.style.getPropertyValue("--reveal-delay") && batchIndex > 0) {
            el.style.setProperty("--reveal-delay", `${Math.min(batchIndex * 65, 260)}ms`);
          }
          batchIndex += 1;
          el.classList.add("is-revealed");
          observer?.unobserve(el);
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -28px 0px" },
    );

    const observeNew = () => {
      document.querySelectorAll<HTMLElement>("[data-rise]:not(.is-revealed)").forEach((node) => observer?.observe(node));
    };

    // Les espaces connectés reçoivent leur contenu après une requête : on
    // surveille les ajouts de nœuds, sans recalculer à chaque rendu mineur.
    const mutation = new MutationObserver(() => {
      window.clearTimeout(mutationTimer);
      mutationTimer = window.setTimeout(observeNew, 40);
    });

    const progress = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const value = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      root.style.setProperty("--scroll-progress", value.toFixed(4));
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        progress();
      });
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        ".card, .metric-card, .service-card, .blood-card, .doctor-card, .location-card, .hospital-card"
      );
      if (!target) return;
      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      target.style.setProperty("--spot-x", `${x.toFixed(1)}%`);
      target.style.setProperty("--spot-y", `${y.toFixed(1)}%`);
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        "button, a, .card, .metric-card, .service-card, .blood-card, .doctor-card, .location-card"
      );
      if (!target || !event.clientX || !event.clientY) return;
      const ring = document.createElement("span");
      ring.className = "ui-tap-ring";
      ring.style.left = `${event.clientX}px`;
      ring.style.top = `${event.clientY}px`;
      document.body.appendChild(ring);
      window.setTimeout(() => ring.remove(), 650);
    };

    const onReducedChange = () => {
      if (reduced.matches) {
        root.classList.remove("js-motion");
        revealAll();
      } else {
        root.classList.add("js-motion");
        observeNew();
        progress();
      }
    };

    observeNew();
    progress();
    mutation.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    reduced.addEventListener("change", onReducedChange);

    return () => {
      observer?.disconnect();
      mutation.disconnect();
      window.clearTimeout(mutationTimer);
      reduced.removeEventListener("change", onReducedChange);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      if (frame) window.cancelAnimationFrame(frame);
      root.style.removeProperty("--scroll-progress");
      root.style.removeProperty("--scroll-sin");
      root.style.removeProperty("--scroll-cos");
      root.style.removeProperty("--scroll-deg");
      root.classList.remove("js-motion");
    };
  }, [pathname]);

  return <div className="scroll-progress" aria-hidden="true" />;
}
