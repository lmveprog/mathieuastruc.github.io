"use client";

import { useEffect, useRef } from "react";

// un seul ciel en caractères, façon ascii-magic : tout l'écran est une image faite de glyphes sur une
// grille monospace. le ciel est une trame de petits signes bleus (. : + x), les nuages des signes plus
// lourds (X 0 S # @) qui virent au crème en sombre, à l'encre sur le papier, avec le haut des nuages
// qui prend la lumière. le dégradé suit la hauteur de l'écran, le défilement fait monter les nuages,
// la souris les épaissit et brouille les lettres autour d'elle. le centre s'efface derrière le texte.

const CELL_W = 10;
const CELL_H = 16;
const RAMP = ".:+xX0S#@"; // du plus léger au plus dense
const SKY = 4; // . : + x font le ciel (en bleu), X 0 S # @ les nuages : comme chez ascii-magic, c'est la couleur qui sépare
const SCRAMBLE = "01<>/{}*";
const GLYPHS = RAMP + SCRAMBLE;
const LEVELS = RAMP.length;
const BANDS = 4; // tranches de hauteur pour le dégradé

type RGB = [number, number, number];
const lerp = (a: RGB, b: RGB, k: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * k)) as RGB;
const rgba = (c: RGB, a: number) => `rgba(${c.join(",")},${a.toFixed(3)})`;

// la teinte d'un signe selon son poids, sa hauteur à l'écran et s'il est éclairé
function tint(dark: boolean, level: number, band: number, lit: boolean) {
  const y = band / (BANDS - 1);
  if (level < SKY) {
    const k = level / (SKY - 1);
    return dark
      ? rgba(lerp([64, 128, 236], [128, 112, 226], y), 0.26 + 0.3 * k)
      : rgba(lerp([74, 110, 186], [150, 112, 186], y), 0.12 + 0.2 * k);
  }
  const k = (level - SKY) / (LEVELS - 1 - SKY);
  if (lit) return dark ? rgba([255, 244, 226], 0.78 + 0.22 * k) : rgba(lerp([226, 132, 70], [204, 98, 46], k), 0.42 + 0.34 * k);
  return dark
    ? rgba(lerp(lerp([150, 176, 232], [176, 160, 224], y), [255, 234, 200], Math.pow(k, 0.7)), 0.46 + 0.52 * k)
    : rgba(lerp(lerp([92, 116, 166], [120, 100, 160], y), [22, 44, 84], k), 0.28 + 0.36 * k);
}

// bruit simplex 2d, graine fixe : le même ciel à chaque visite
function makeNoise(seed = 11) {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let s = seed;
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [p[i], p[j]] = [p[j], p[i]];
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const G = [1, 1, -1, 1, 1, -1, -1, -1, 1, 0, -1, 0, 0, 1, 0, -1];
  const F2 = 0.5 * (Math.sqrt(3) - 1);
  const G2 = (3 - Math.sqrt(3)) / 6;
  return (xin: number, yin: number) => {
    const s2 = (xin + yin) * F2;
    const i = Math.floor(xin + s2);
    const j = Math.floor(yin + s2);
    const t = (i + j) * G2;
    const x0 = xin - (i - t);
    const y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0;
    const j1 = 1 - i1;
    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2;
    const y2 = y0 - 1 + 2 * G2;
    const ii = i & 255;
    const jj = j & 255;
    let n = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) {
      const g = (perm[ii + perm[jj]] & 7) * 2;
      t0 *= t0;
      n += t0 * t0 * (G[g] * x0 + G[g + 1] * y0);
    }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) {
      const g = (perm[ii + i1 + perm[jj + j1]] & 7) * 2;
      t1 *= t1;
      n += t1 * t1 * (G[g] * x1 + G[g + 1] * y1);
    }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) {
      const g = (perm[ii + 1 + perm[jj + 1]] & 7) * 2;
      t2 *= t2;
      n += t2 * t2 * (G[g] * x2 + G[g + 1] * y2);
    }
    return 70 * n;
  };
}

// petit hachage stable par case, pour le scintillement
const hash = (a: number, b: number, c: number) => {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};


export default function AsciiBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const noise = makeNoise();
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const atlas = document.createElement("canvas");
    const actx = atlas.getContext("2d");
    if (!actx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let field = new Float32Array(0);
    let frame = 0;
    let last = 0;
    let elapsed = 0;
    let dark = false;
    let cursorX = -1000;
    let cursorY = -1000;
    let cursorPresence = 0;
    let cursorTarget = 0;
    let scroll = window.scrollY / Math.max(1, window.innerHeight);
    let scrollTarget = scroll;
    let mask: CanvasGradient;

    // une planche de tous les glyphes dans toutes les teintes : on copie des bouts d'image au lieu de
    // dessiner du texte à chaque case (beaucoup plus léger). ligne = (bande * 2 + éclairé) * LEVELS + poids
    const atlasRow = (band: number, lit: boolean, level: number) => (band * 2 + (lit ? 1 : 0)) * LEVELS + level;
    const buildAtlas = () => {
      atlas.width = GLYPHS.length * CELL_W * dpr;
      atlas.height = BANDS * 2 * LEVELS * CELL_H * dpr;
      actx.setTransform(dpr, 0, 0, dpr, 0, 0);
      actx.clearRect(0, 0, atlas.width, atlas.height);
      actx.font = "13.5px ui-monospace, SFMono-Regular, Menlo, monospace";
      actx.textAlign = "center";
      actx.textBaseline = "middle";
      for (let band = 0; band < BANDS; band++)
        for (const lit of [false, true])
          for (let level = 0; level < LEVELS; level++) {
            const r = atlasRow(band, lit, level);
            actx.fillStyle = tint(dark, level, band, lit);
            for (let g = 0; g < GLYPHS.length; g++) actx.fillText(GLYPHS[g], g * CELL_W + CELL_W / 2, r * CELL_H + CELL_H / 2 + 0.5);
          }
    };

    const stamp = (glyph: number, row: number, c: number, r: number) => {
      ctx.drawImage(atlas, glyph * CELL_W * dpr, row * CELL_H * dpr, CELL_W * dpr, CELL_H * dpr, c * CELL_W, r * CELL_H, CELL_W, CELL_H);
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const t = elapsed / 1000;
      const yOff = scroll * rows * 0.42; // les nuages montent moins vite que la page
      const wind = t * 0.045;
      const radius = 110;

      // 1er passage : la hauteur du nuage dans chaque case
      for (let r = 0; r < rows; r++) {
        const ny = (r + yOff) * 0.046;
        const horizon = (r / rows) * 0.34 - 0.1; // le bas de l'écran est plus chargé
        for (let c = 0; c < cols; c++) {
          const nx = c * 0.025 + wind;
          // un peu de distorsion pour des nuages qui bourgeonnent au lieu de taches rondes
          const warp = noise(nx * 0.5 + t * 0.02, ny * 0.5) * 0.9;
          const f =
            0.5 * noise(nx + warp, ny) +
            0.25 * noise(nx * 2.1 + warp, ny * 2.1 - t * 0.03) +
            0.125 * noise(nx * 4.3, ny * 4.3 + t * 0.05);
          let v = 0.5 + f * 0.62 + horizon;
          if (cursorPresence > 0.01) {
            const dx = c * CELL_W + CELL_W / 2 - cursorX;
            const dy = r * CELL_H + CELL_H / 2 - cursorY;
            v += Math.exp(-(dx * dx + dy * dy) / (2 * radius * radius)) * 0.3 * cursorPresence;
          }
          field[r * cols + c] = v;
        }
      }

      // 2e passage : le signe et sa teinte, puis on tamponne
      const flick = Math.floor(t * 3);
      const rowShift = Math.floor(yOff);
      for (let r = 0; r < rows; r++) {
        const band = Math.min(BANDS - 1, Math.floor((r / rows) * BANDS));
        for (let c = 0; c < cols; c++) {
          const v = field[r * cols + c];
          let level: number;
          if (v < 0.56) {
            level = Math.floor(Math.min(0.999, Math.max(0, (v - 0.15) / 0.41)) * SKY);
            // le ciel est une trame aérée : une case sur deux ou trois seulement
            if (hash(c, r + rowShift, 7) > 0.3 + level * 0.14) continue;
          } else {
            level = SKY + Math.min(LEVELS - 1 - SKY, Math.floor(((v - 0.56) / 0.36) * (LEVELS - SKY)));
          }
          // le haut d'un nuage = plus haut ici que deux lignes au-dessus : il prend la lumière
          const lit = level >= SKY && r > 1 && v - field[(r - 2) * cols + c] > 0.085;
          let glyph = level;
          let near = 0;
          if (cursorPresence > 0.01) {
            const dx = c * CELL_W - cursorX;
            const dy = r * CELL_H - cursorY;
            near = Math.exp(-(dx * dx + dy * dy) / (2 * 70 * 70)) * cursorPresence;
          }
          // de rares lettres se brouillent, beaucoup plus près de la souris
          if (hash(c, r, flick) < 0.004 + near * 0.45) glyph = LEVELS + Math.floor(hash(r, c, flick) * SCRAMBLE.length);
          stamp(glyph, atlasRow(band, lit, level), c, r);
        }
      }

      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = mask;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      cols = Math.ceil(width / CELL_W);
      rows = Math.ceil(height / CELL_H);
      field = new Float32Array(cols * rows);
      buildAtlas();
      // plein sur les côtés, presque effacé derrière la colonne de texte
      mask = ctx.createLinearGradient(0, 0, width, 0);
      if (width < 900) {
        // sur téléphone le texte prend toute la largeur : le ciel reste un voile, un peu plus présent aux bords
        mask.addColorStop(0, "rgba(0,0,0,0.12)");
        mask.addColorStop(0.12, "rgba(0,0,0,0.04)");
        mask.addColorStop(0.88, "rgba(0,0,0,0.04)");
        mask.addColorStop(1, "rgba(0,0,0,0.12)");
      } else {
        // plein sur les côtés, puis un fondu qui commence avant la colonne de texte (640 px) :
        // derrière le texte il ne reste qu'une trace
        const margin = Math.max(0.04, (width - 900) / 2 / width);
        const column = Math.max(margin + 0.02, (width - 680) / 2 / width);
        mask.addColorStop(0, "rgba(0,0,0,0.9)");
        mask.addColorStop(margin * 0.45, "#000");
        mask.addColorStop(margin, "rgba(0,0,0,0.14)");
        mask.addColorStop(column, "rgba(0,0,0,0.025)");
        mask.addColorStop(0.5, "rgba(0,0,0,0.015)");
        mask.addColorStop(1 - column, "rgba(0,0,0,0.025)");
        mask.addColorStop(1 - margin, "rgba(0,0,0,0.14)");
        mask.addColorStop(1 - margin * 0.45, "#000");
        mask.addColorStop(1, "rgba(0,0,0,0.9)");
      }
      draw();
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 1000 / (width < 900 ? 20 : 30)) return;
      const dt = Math.min(now - last, 80);
      last = now;
      elapsed += dt;
      const smooth = 1 - Math.exp(-dt / 350);
      cursorPresence += (cursorTarget - cursorPresence) * smooth;
      scroll += (scrollTarget - scroll) * smooth;
      draw();
    };
    const syncPlayback = () => {
      cancelAnimationFrame(frame);
      if (!motion.matches && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      } else {
        draw();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      cursorX = event.clientX;
      cursorY = event.clientY;
      cursorTarget = 1;
    };
    const onScroll = () => {
      scrollTarget = window.scrollY / Math.max(1, height);
      if (motion.matches) {
        scroll = scrollTarget;
        draw();
      }
    };
    const onLeave = () => {
      cursorTarget = 0;
    };
    const onOut = (event: PointerEvent) => {
      if (!event.relatedTarget) onLeave();
    };
    const onTheme = () => {
      dark = document.documentElement.dataset.theme === "dark";
      if (width) {
        buildAtlas();
        draw();
      }
    };
    onTheme();
    resize();
    syncPlayback();
    const observer = new MutationObserver(onTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointerout", onOut);
    window.addEventListener("blur", onLeave);
    document.addEventListener("visibilitychange", syncPlayback);
    motion.addEventListener("change", syncPlayback);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointerout", onOut);
      window.removeEventListener("blur", onLeave);
      document.removeEventListener("visibilitychange", syncPlayback);
      motion.removeEventListener("change", syncPlayback);
    };
  }, []);

  return <canvas ref={canvasRef} className="ascii-bg" aria-hidden="true" />;
}
