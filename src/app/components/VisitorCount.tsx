"use client";

import { useEffect, useState } from "react";

// le compteur, en haut de la carte de profil : les visiteurs uniques du domaine selon Cloudflare, cumulés jour par
// jour (servis par le service "guests" du vps). chaque chiffre dans sa case, comme un compteur. si le service ne
// répond pas, le bloc n'apparaît tout simplement pas.
const ENDPOINT = "https://matheusgen.eu/api/guests/mathieuastruc";

export default function VisitorCount() {
  const [target, setTarget] = useState<number | null>(null);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(ENDPOINT, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: { visitors: number }) => {
        if (!cancelled && Number.isFinite(d.visitors)) setTarget(d.visitors);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // le chiffre monte de 0 à la valeur en ~1 s, sauf si l'utilisateur
  // préfère moins d'animations
  useEffect(() => {
    if (target === null) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || target === 0) {
      setShown(target);
      return;
    }
    const start = performance.now();
    const dur = 1100;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  if (target === null) return null;

  // autant de cases que de chiffres au total, pendant que le compte monte : la largeur ne bouge pas
  const width = String(target).length;
  const digits = String(shown).padStart(width, "0").split("");
  return (
    <aside className="visitors" aria-label={`${target.toLocaleString("en-US")} visitors`}>
      <span className="visitors-count" aria-hidden="true">
        {digits.map((d, k) => (
          <span key={k} className={`visitors-digit${k > 0 && (width - k) % 3 === 0 ? " visitors-digit--group" : ""}`}>{d}</span>
        ))}
      </span>
      <span className="visitors-label">visitors</span>
    </aside>
  );
}
