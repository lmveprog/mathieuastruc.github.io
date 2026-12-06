"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

export type Photo = {
  thumb: string;
  full: string;
  size: [number, number];
  alt: string;
  caption: string;
  tilt?: number;
};

// petit polaroid penché au bout d'une ligne de projet, la photo s'ouvre en grand au clic.
// avec plusieurs photos ça fait une petite pile (les deux premières) qui s'ouvre en éventail au survol,
// et le clic les pose toutes côte à côte.
// le dialog vit dans le body : sinon survoler la photo ouverte réveille la ligne en dessous
export default function ProjectPhoto({ photos }: { photos: Photo[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const stack = photos.length > 1;
  const open = () => dialog.current?.showModal();
  const label = photos.map((p) => p.caption).join(", ");

  const card = (p: Photo, i: number) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={p.thumb} alt="" width={432} height={288} loading="lazy" decoding="async" key={i} />
  );

  return (
    <>
      {stack ? (
        <button type="button" className="project-stack" onClick={open} aria-label={`open photos: ${label}`}>
          {/* la première photo passe devant : on dessine la pile de l'arrière vers l'avant */}
          {photos
            .slice(0, 2)
            .map((p, i) => (
              <span
                key={p.thumb}
                className={`project-thumb ${i === 0 ? "project-thumb--front" : "project-thumb--back"}`}
                style={{ "--tilt": `${p.tilt ?? (i === 0 ? 2.5 : -5)}deg` } as CSSProperties}
              >
                {card(p, i)}
              </span>
            ))
            .reverse()}
        </button>
      ) : (
        <button
          type="button"
          className="project-thumb"
          style={{ "--tilt": `${photos[0].tilt ?? -3}deg` } as CSSProperties}
          onClick={open}
          aria-label={`open photo: ${label}`}
        >
          {card(photos[0], 0)}
        </button>
      )}

      {mounted
        ? createPortal(
            <dialog
              ref={dialog}
              className={`photo-dialog${stack ? " photo-dialog--many" : ""}`}
              aria-label={label}
              style={{ "--n": photos.length } as CSSProperties}
              onClick={() => dialog.current?.close()}
            >
              {photos.map((p) => (
                <figure key={p.full}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.full} alt={p.alt} width={p.size[0]} height={p.size[1]} loading="lazy" decoding="async" />
                  <figcaption>{p.caption}</figcaption>
                </figure>
              ))}
            </dialog>,
            document.body,
          )
        : null}
    </>
  );
}
