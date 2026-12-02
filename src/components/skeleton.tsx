"use client";

import type { ReactNode } from "react";

/* ---------- Squelettes d'état de chargement ---------- */

export function SkeletonText({ width = "100%", variant = "md", className = "" }: { width?: string; variant?: "sm" | "md" | "lg"; className?: string }) {
  const map = { sm: "skeleton-text sm", md: "skeleton-text", lg: "skeleton-text lg" };
  return <div className={`${map[variant]} ${className}`} style={{ width }} />;
}

export function SkeletonLine({ width = "45%", className = "" }: { width?: string; className?: string }) {
  return <div className={`skeleton-line ${className}`} style={{ width }} />;
}

export function SkeletonAvatar({ size = 40, className = "" }: { size?: number; className?: string }) {
  return <div className={`skeleton-avatar ${className}`} style={{ width: size, height: size, minWidth: size }} />;
}

export function SkeletonCard({ className = "" }: { className?: string }) {
  return <div className={`skeleton-card ${className}`} />;
}

export function SkeletonList({ count = 5, className = "" }: { count?: number; className?: string }) {
  return (
    <div className={`skeleton-list ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="skeleton-item reveal-item" style={{ animationDelay: `${i * 60}ms` }}>
          <div className="skeleton-avatar-sm" style={{ marginRight: "10px" }} />
          <div className="skeleton-line wide" style={{ marginTop: "4px" }} />
          <div className="skeleton-line sm" style={{ marginTop: "6px" }} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonGrid({ cols = 3, className = "" }: { cols?: number; className?: string }) {
  return (
    <div className={`skeleton-grid ${className}`} style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: "16px" }}>
      {Array.from({ length: cols }).map((_, i) => (
        <div key={i} className="skeleton-card reveal-item" style={{ animationDelay: `${i * 80}ms` }} />
      ))}
    </div>
  );
}

/* ---------- Wrapper de transition de page ---------- */

type PageTransitionProps = { children: ReactNode; className?: string };
export function PageTransition({ children, className = "" }: PageTransitionProps) {
  return <div className={`page-transition ${className}`}>{children}</div>;
}

/* ---------- Badge de notification pulsant ---------- */

export function PulseBadge({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`badge-pulse ${className}`}>{children}</span>;
}
