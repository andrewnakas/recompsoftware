// Latest release per project for the browser-side "Following" feature (lib/follows.ts): { d, r: { slug: [version, date] } }.
// Same release the project page shows (daily GitHub stats first, then the entry's own). Fetched only by people who follow something.
import { projects, statsFor, statsDate } from '../lib/data';

export function GET() {
  const r: Record<string, [string, string]> = {};
  for (const p of projects()) {
    const rel = statsFor(p)?.release ?? p.latestRelease;
    if (rel?.version) r[p.slug] = [rel.version, (rel.date ?? '').slice(0, 10)];
  }
  return new Response(JSON.stringify({ d: statsDate(), r }), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
