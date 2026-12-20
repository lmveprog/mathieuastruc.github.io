"use client";

import Card from "../Card";
import type { Overview } from "@/app/api/admin/overview/route";

// l'affluence de mes sites : visiteurs uniques par jour, comptes par le service guests du vps (un navigateur une fois
// par jour, empreinte hachee, ni cookie ni ip stockee). l'historique par jour commence le 27 novembre 2026.

const SITES = [
  { key: "mathieuastruc", name: "mathieuastruc.com", url: "https://mathieuastruc.com/" },
  { key: "franceciv", name: "franceciv", url: "https://mathieuastruc.com/franceciv/" },
  { key: "europeciv", name: "europeciv", url: "https://mathieuastruc.com/europeciv/" },
  { key: "worldciv", name: "worldciv", url: "https://mathieuastruc.com/worldciv/" },
  { key: "civgame", name: "civgame", url: "https://mathieuastruc.com/civgame/" },
];
const DAYS = 30;
const nf = new Intl.NumberFormat("fr-FR");

// les 30 derniers jours, en dates utc comme le compteur
function lastDays(n: number) {
  const end = new Date();
  return Array.from({ length: n }, (_, k) => {
    const d = new Date(end);
    d.setUTCDate(end.getUTCDate() - (n - 1 - k));
    return d.toISOString().slice(0, 10);
  });
}

// des barres sur les 30 derniers jours, une info-bulle par jour
function Bars({ series, days, label }: { series: number[]; days: string[]; label: string }) {
  const max = Math.max(1, ...series);
  return (
    <svg className="traffic-bars" viewBox={`0 0 ${DAYS * 5} 40`} preserveAspectRatio="none" role="img" aria-label={label}>
      {series.map((v, k) => {
        const h = Math.max(v ? 1.5 : 0, (v / max) * 40);
        return <rect key={k} x={k * 5} y={40 - h} width={3.6} height={h}><title>{`${days[k]} : ${nf.format(v)}`}</title></rect>;
      })}
    </svg>
  );
}

// Cloudflare : visiteurs uniques (adresses IP distinctes par jour) sur tout mathieuastruc.com, robots compris
function CloudflareRow({ cf, days }: { cf: NonNullable<NonNullable<Overview["guests"]>["cloudflare"]>; days: string[] }) {
  const series = days.map((d) => cf.days?.[d] || 0);
  const today = series[series.length - 1], yesterday = series[series.length - 2];
  const week = series.slice(-7).reduce((a, b) => a + b, 0);
  const month = series.reduce((a, b) => a + b, 0);
  return (
    <section className="traffic-cf">
      <div>
        <span className="traffic-name">tout le domaine · Cloudflare</span>
        <p className="big">{nf.format(today)}</p>
        <p className="muted traffic-sub">aujourd&apos;hui (jour utc) · hier {nf.format(yesterday)}</p>
      </div>
      <div>
        <Bars series={series} days={days} label={`Cloudflare : visiteurs uniques des ${DAYS} derniers jours`} />
        <dl className="traffic-figures">
          <div><dt>7 jours</dt><dd>{nf.format(week)}</dd></div>
          <div><dt>30 jours</dt><dd>{nf.format(month)}</dd></div>
          <div><dt>depuis le {cf.first ? new Date(cf.first + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "début"}</dt><dd>{nf.format(cf.total)}</dd></div>
        </dl>
      </div>
    </section>
  );
}

export default function Traffic({ guests, i }: { guests: Overview["guests"]; i: number }) {
  const days = lastDays(DAYS);
  const sites = guests?.sites || {};
  return (
    <Card title="affluence" span={12} i={i} aside={<span className="muted">visiteurs uniques par jour</span>}>
      {!guests ? (
        <p className="empty">compteur indisponible</p>
      ) : (
        <>
        {guests.cloudflare ? <CloudflareRow cf={guests.cloudflare} days={days} /> : null}
        <div className="traffic">
          {SITES.map((s) => {
            const g = sites[s.key];
            const series = days.map((d) => g?.days?.[d] || 0);
            const week = series.slice(-7).reduce((a, b) => a + b, 0);
            const month = series.reduce((a, b) => a + b, 0);
            return (
              <section key={s.key} className="traffic-site">
                <a href={s.url} target="_blank" rel="noreferrer" className="traffic-name">{s.name}</a>
                <p className="big">{g ? nf.format(g.today) : "–"}</p>
                <p className="muted traffic-sub">aujourd&apos;hui</p>
                <Bars series={series} days={days} label={`${s.name} : visiteurs des ${DAYS} derniers jours`} />
                <dl className="traffic-figures">
                  <div><dt>7 jours</dt><dd>{nf.format(week)}</dd></div>
                  <div><dt>30 jours</dt><dd>{nf.format(month)}</dd></div>
                  <div><dt>depuis le début</dt><dd>{g ? nf.format(g.visitors) : "–"}</dd></div>
                </dl>
              </section>
            );
          })}
        </div>
        </>
      )}
      <p className="hint">en haut, Cloudflare : chaque adresse IP compte une fois par jour, robots compris (c&apos;est le total affiché en bas du portfolio). en dessous, mon compteur : un navigateur une fois par jour, sans robots, par site, depuis le 27 novembre 2026 (worldciv et civgame depuis le 28).</p>
    </Card>
  );
}
