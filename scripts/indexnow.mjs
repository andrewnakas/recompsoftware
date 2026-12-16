// Ping IndexNow (Bing, Yandex, Seznam…) with the pages that CHANGED since the live deploy, not the whole sitemap.
// Usage: node scripts/indexnow.mjs [--prev <sitemap.xml>] [--daily] [--if-due] [--dry]
//   --prev   the sitemap that was live before this deploy (site.yml saves it before `wrangler deploy`).
//            Without it the live sitemap is fetched, which only works when this runs BEFORE the deploy.
//   --daily  the daily-stats run: also ping the list pages without a lastmod (home, news, lists) once a day.
//   --if-due (Workers Builds deploy step): ping only when scripts/cf/build.mjs took today's stats snapshot; counts as --daily.
//   --dry    print what would be sent.
// Why: until 2026-12-16 every deploy (each push + every 6 h) re-sent all ~2,500 URLs, telling Bing that every page
// changed several times a day. A page now counts as changed when it is new or its sitemap lastmod moved
// (project pages: entry checked or new release; hubs: newest of their projects).
import fs from 'node:fs';
const KEY = '0b91c87ee571133329637237ec2b8697';
const HOST = 'https://recompsoftware.com';
const FLAG = new URL('../.cache/indexnow-due', import.meta.url);
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const DRY = args.includes('--dry');
if (args.includes('--if-due') && !fs.existsSync(FLAG)) { console.log('indexnow: not due'); process.exit(0); }
const DAILY = args.includes('--daily') || args.includes('--if-due');

/** loc -> lastmod ('' when the URL has none) */
const parse = (xml) => new Map([...xml.matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?<\/url>/g)].map((m) => [m[1], m[2] ?? '']));

const next = parse(fs.readFileSync(new URL('../apps/web/dist/sitemap.xml', import.meta.url), 'utf8'));
let prevXml = '';
const prevFile = opt('--prev');
if (prevFile && fs.existsSync(prevFile)) prevXml = fs.readFileSync(prevFile, 'utf8');
else {
  try { const r = await fetch(`${HOST}/sitemap.xml`); if (r.ok) prevXml = await r.text(); } catch {}
}
const prev = parse(prevXml);
if (!prev.size) {
  // Without the old sitemap every URL would look new; send nothing rather than flood (the next deploy catches up).
  console.log('indexnow: no previous sitemap to compare with, skipping');
  process.exit(0);
}

const added = [], changed = [], undated = [];
for (const [loc, mod] of next) {
  if (!prev.has(loc)) added.push(loc);
  else if (mod && mod !== prev.get(loc)) changed.push(loc);
  else if (!mod) undated.push(loc);
}
// List pages without a lastmod (home, news, lists, categories) change whenever a project is added, so send them
// when one was, and once a day otherwise.
const urls = [...added, ...changed, ...(added.length || DAILY ? undated : [])];
console.log(`indexnow: ${added.length} new, ${changed.length} changed, ${added.length || DAILY ? undated.length : 0} list pages (of ${next.size} in the sitemap)`);
if (!urls.length) process.exit(0);
if (DRY) { console.log(urls.slice(0, 50).join('\n') + (urls.length > 50 ? `\n… ${urls.length - 50} more` : '')); process.exit(0); }
try {
  const r = await fetch('https://www.bing.com/indexnow', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: 'recompsoftware.com', key: KEY, keyLocation: `${HOST}/${KEY}.txt`, urlList: urls.slice(0, 10000) }),
  });
  console.log(`indexnow: sent ${urls.length} -> HTTP ${r.status}`);
} catch (e) { console.log(`indexnow: failed (${e.message})`); }
fs.rmSync(FLAG, { force: true });
