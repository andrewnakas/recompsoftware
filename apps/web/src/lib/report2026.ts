// "State of Recomps 2026": year-in-review numbers for /state-of-recomps-2026/, computed from the catalogue at build
// time. The year is fixed (not new Date()), so the page keeps describing 2026 after New Year.
// "Started" = the month the project's repository was created (spot-checked against the GitHub API 2026-12-16).
import { projects, statsFor, statsDate, history, news, shortName, type Project, type Provenance } from './data';

export const YEAR = 2026;
const Y = String(YEAR);
const isGame = (p: Project) => p.category === 'games';
export type Kind = 'recomp' | 'decomp' | 'other';
export const kindOf = (p: Project): Kind => (p.method === 'static-recomp' ? 'recomp' : p.method.includes('decomp') ? 'decomp' : 'other');
export const KIND_LABEL: Record<Kind, string> = { recomp: 'Static recomps', decomp: 'Decomps', other: 'Rewrites, ports & clean-room' };
const stars = (p: Project) => statsFor(p)?.stars ?? 0;
const releaseOf = (p: Project) => statsFor(p)?.release ?? p.latestRelease;
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function report() {
  const all = projects();
  const games = all.filter(isGame);
  const startedIn = (y: string) => games.filter((p) => (p.started ?? '').startsWith(y));
  const born = startedIn(Y);

  // Game projects started per year, 2019 to YEAR.
  const years = Array.from({ length: 8 }, (_, i) => String(YEAR - 7 + i)).map((y) => ({ label: y, value: startedIn(y).length }));
  const prior6 = years.slice(1, 7).reduce((s, y) => s + y.value, 0); // the six years before YEAR
  const priorRange = `${YEAR - 6}–${YEAR - 1}`;

  // Started per month in YEAR, split by kind.
  const months = MONTHS.map((label, i) => {
    const m = `${Y}-${String(i + 1).padStart(2, '0')}`;
    const list = born.filter((p) => p.started?.startsWith(m));
    return { label, full: FULL[i], recomp: list.filter((p) => kindOf(p) === 'recomp').length, decomp: list.filter((p) => kindOf(p) === 'decomp').length, other: list.filter((p) => kindOf(p) === 'other').length };
  });
  const peak = months.reduce((a, b) => (b.recomp + b.decomp + b.other > a.recomp + a.decomp + a.other ? b : a));
  const byKind = (['recomp', 'decomp', 'other'] as Kind[]).map((k) => ({ k, n: born.filter((p) => kindOf(p) === k).length }));

  // Which consoles.
  const platCount = new Map<string, number>();
  for (const p of born) platCount.set(p.originalPlatform, (platCount.get(p.originalPlatform) ?? 0) + 1);
  const platforms = [...platCount].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, value]) => ({ label: shortName(name), name, value }));
  const recompPlat = new Map<string, number>();
  for (const p of born.filter((x) => kindOf(x) === 'recomp')) recompPlat.set(p.originalPlatform, (recompPlat.get(p.originalPlatform) ?? 0) + 1);
  const recompPlats = [...recompPlat].sort((a, b) => b[1] - a[1]);
  const topRecompPlat = recompPlats[0];
  const autumn = (p: Project) => /^\d{4}-(09|10|11|12)/.test(p.started ?? '');
  const autumnShare = pct(born.filter(autumn).length, born.length);

  // How the new projects describe their use of AI (self-described labels, see /about/).
  const order: Provenance[] = ['ai-assisted', 'ai-generated', 'human-led', 'unknown'];
  const provenance = order.map((k) => ({ k, value: born.filter((p) => p.provenance === k).length }));
  const aiShare = pct(provenance[0].value + provenance[1].value, born.length);
  const recompBorn = born.filter((p) => kindOf(p) === 'recomp');
  const recompAiShare = pct(recompBorn.filter((p) => p.provenance === 'ai-assisted' || p.provenance === 'ai-generated').length, recompBorn.length);

  // Releases: game projects whose latest release is dated YEAR shipped at least one release this year.
  const shipped = games.filter((p) => (releaseOf(p)?.date ?? '').startsWith(Y));
  const shippedNew = shipped.filter((p) => (p.started ?? '').startsWith(Y)).length;
  const onPcNew = born.filter((p) => (p.status === 'released' || p.status === 'complete') && releaseOf(p) && p.targets.some((t) => /windows|linux|mac|steam deck/i.test(t))).length;

  // Most-starred game projects started in YEAR, and the games that gained the most stars in the last 30 days.
  const topNew = [...born].sort((a, b) => stars(b) - stars(a)).slice(0, 10);
  const grown = games.map((p) => ({ p, delta: statsFor(p)?.starsMonth ?? 0 })).filter((g) => g.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, 10);

  // The year's stories: history events + milestone/announcement/industry news dated YEAR.
  // A history event and a news item about the same thing (same month, same first two words) count once.
  const seen = new Set<string>();
  const stories = [
    ...history().flatMap((e) => e.events).filter((e) => e.date.startsWith(Y)).map((e) => ({ date: e.date, title: e.title, source: e.source, kind: 'scene' })),
    ...news().filter((n) => n.date.startsWith(Y) && n.kind && n.kind !== 'release').map((n) => ({ date: n.date, title: n.title, source: n.source, kind: n.kind! })),
  ].filter((s) => { const k = `${s.date.slice(0, 7)} ${s.title.toLowerCase().split(/\s+/).slice(0, 2).join(' ')}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => b.date.localeCompare(a.date));
  const takedowns = stories.filter((s) => /take(s|n)? ?down|remove|suspend|offline|dmca/i.test(s.title));

  const asOf = statsDate();
  return {
    asOf, born: born.length, games: games.length, years, prior6, priorRange, months, peak, byKind, platforms, topRecompPlat,
    provenance, aiShare, recompPlats: recompPlats.slice(0, 3).map(([name]) => shortName(name)), autumnShare, recompAiShare, recompBorn: recompBorn.length, shipped: shipped.length, shippedNew, onPcNew,
    topNew, grown, stories, takedowns,
  };
}
