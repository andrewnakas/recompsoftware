import { projects, platforms, gameHubs, statsFor, indexable, CATEGORIES, type Project } from '../lib/data';

const pages = ['/', '/projects/', '/trending/', '/progress/', '/play/', '/history/', '/lineage/', '/news/', '/this-week/', '/platforms/', '/game/', '/recompiled-games-list/', '/decompiled-games-list/', '/human-made-decomps-and-recomps/', '/what-is-a-recomp/', '/state-of-recomps-2026/', '/gta-6-pc/', '/about/', '/terms/', '/privacy/', '/takedown/', '/store/'];

// lastmod for a project page = newest of: entry checked, latest release. Not the repo's last push: that moved
// ~500 dates a day without the page saying anything new (scripts/indexnow.mjs pings pages whose lastmod moved).
const lastmod = (p: Project) => {
  const s = statsFor(p);
  const d = [p.checked, p.latestRelease?.date, s?.release?.date].filter(Boolean).map((x) => String(x).slice(0, 10)).sort().pop();
  return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
};
// a platform or game page changes when one of its projects does
const newest = (list: Project[]) => list.map(lastmod).filter(Boolean).sort().pop() ?? null;

export function GET() {
  const all = projects();
  const urls = [
    ...pages,
    ...CATEGORIES.map((c) => `/${c.id}/`),
    ...all.filter(indexable).map((p) => [`/p/${p.slug}/`, lastmod(p)] as const),
    ...all.filter((p) => p.playable?.launch === 'frame').map((p) => [`/play/${p.slug}/`, lastmod(p)] as const),
    ...platforms().map((p) => [`/platforms/${p.slug}/`, newest(p.list)] as const),
    ...gameHubs().map((h) => [`/game/${h.slug}/`, newest(h.list)] as const),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => {
    const [loc, mod] = typeof u === 'string' ? [u, null] : u;
    return `<url><loc>https://recompsoftware.com${loc}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}</url>`;
  }).join('')}</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
