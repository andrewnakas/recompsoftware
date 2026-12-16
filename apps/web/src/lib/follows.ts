// Followed projects, kept in this browser only (localStorage 'follows'); nothing is sent to the site.
// { [slug]: { n: name, v: release version last seen (null = none yet), at: ISO date followed } }
// Client-side only: import from <script> tags, never from frontmatter.
export interface Follow { n: string; v: string | null; at: string }
export type Follows = Record<string, Follow>;
const KEY = 'follows';

export function readFollows(): Follows {
  try { const f = JSON.parse(localStorage.getItem(KEY) || '{}'); return f && typeof f === 'object' && !Array.isArray(f) ? f : {}; } catch { return {}; }
}
function write(f: Follows): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(f)); } catch { return false; }
  document.dispatchEvent(new CustomEvent('follows-changed'));
  return true;
}
export const canStore = () => { try { localStorage.setItem('follows-test', '1'); localStorage.removeItem('follows-test'); return true; } catch { return false; } };

/** Turns following on or off; returns false when storage is blocked (private mode, blocked site data). */
export function setFollow(slug: string, name: string, version: string | null, on: boolean): boolean {
  const f = readFollows();
  if (on) f[slug] = { n: name, v: version, at: new Date().toISOString().slice(0, 10) };
  else delete f[slug];
  return write(f);
}
/** Marks the given versions as seen (opening a project page or "Mark all as seen"). */
export function markSeen(seen: Record<string, string | null>) {
  const f = readFollows();
  let changed = false;
  for (const [slug, v] of Object.entries(seen)) if (f[slug] && v && f[slug].v !== v) { f[slug].v = v; changed = true; }
  if (changed) write(f);
}

/** Latest release per project, from /follow.json: { d: stats date, r: { slug: [version, date] } } */
export interface Releases { d: string | null; r: Record<string, [string, string]> }
let cache: Promise<Releases | null> | null = null;
export const loadReleases = () => (cache ??= fetch('/follow.json').then((r) => (r.ok ? r.json() : null)).catch(() => null));

/** Followed projects whose latest release differs from the one last seen. */
export const withNews = (f: Follows, rel: Releases) => Object.keys(f).filter((s) => rel.r[s] && rel.r[s][0] !== f[s].v);

export const track = (event: string, params: Record<string, unknown>) => (window as any).gtag?.('event', event, params);
