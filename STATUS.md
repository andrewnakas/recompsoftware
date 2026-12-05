# Recomp hub — STATUS

Site: recompsoftware.com (owner bought only this one; recompiledsoftware.com was never registered). GitHub: andrewnakas/recompsoftware. Plan: `C:\Users\andre\.claude\plans\joyful-swimming-heron.md`.

## Layout
- `apps/web` — Astro 5 static site (theme forked from skatemods; accent phosphor green). `npm run build` = validate + astro build → `apps/web/dist`.
- `data/projects/{games,apps,os,tools,preservation}.json` — catalogue (schema: `data/SCHEMA.md`). `data/history.json`, `data/lineage.json`, `data/news.json` (published news, human-checked).
- `data/stats/` — daily GitHub snapshots (`scripts/fetch-stats.mjs`), `latest.json` drives trending. Bootstraps 7/30-day deltas from the newest 100 stargazer timestamps until real snapshots exist.
- `data/inbox/` — PRIVATE leads (gitignored): `<date>-sweep.json` from `scripts/intel/sweep.mjs` (GitHub search, Reddit Atom feeds, news RSS, lobste.rs/HN), `<date>-discord.md` from Chrome sweeps. Leads → verified → `news.json` / catalogue entries.
- `data/sources/feeds.json` (queries, subreddits, feeds), `discord.json` (servers, channels, last sweep), `seen.json` (dedupe).
- `RECOMP_DATA=<dir>` points the site/scripts at another data dir (fixtures).

## Commands
- `node scripts/validate.mjs` · `node scripts/fetch-stats.mjs` · `node scripts/intel/sweep.mjs --days 7`
- `cd apps/web && npm run build` · preview: `npx astro preview`
- CI-equivalent build (R2 data, snapshot, pictures): `cd apps/web && npm run cf-build && npm run cf-deploy`
- Deploy: `cd apps/web && npm run build && npx wrangler@4 deploy` (Workers static assets, config apps/web/wrangler.jsonc; live preview https://recompsoftware.andrew-nakas.workers.dev). Do NOT use `wrangler pages project create`: it rewrote the Astro config to an SSR adapter.

## Hosting move: everything on Cloudflare (started 2026-10-19)
Goal: recompsoftware.com fully on Cloudflare (registrar, DNS, build, deploy, schedules, generated data). Only the source repo stays on GitHub (Workers Builds pulls from it; /submit/ uses its issues) and GitHub's API stays a data source. GA4 + the Search Console meta tag are Google by design and stay. No downtime: the Worker keeps serving the whole time; Actions keeps running until Workers Builds is proven.

Audit (2026-10-19):
| Piece | Was | Now / target |
|---|---|---|
| Serving | CF Worker `recompsoftware` (static assets, custom domains apex + www) | unchanged |
| DNS | CF zone ab1a2756…, NS rosa/vin.ns.cloudflare.com, Free plan | done |
| Registrar | Namecheap, registered 2026-10-14, clientTransferProhibited, expires 2027-10-14 | CF Registrar; ICANN 60-day lock → transfer possible from 2026-12-14 (owner) |
| Email | MX eforward1-5.registrar-servers.com + SPF include:spf.efwd… (Namecheap forwarding, dies with the transfer); CF Email Routing on the zone = unconfigured, andrew.nakas@gmail.com is already a verified destination on the account | CF Email Routing (dashboard "Get started" replaces the eforward MX/SPF; catch-all → the verified Gmail) or delete the MX/SPF if unused (owner: DNS scope) |
| Build + deploy | GitHub Actions `site.yml` on push + every 6 h | Workers Builds on `recompsoftware`: root `apps/web`, build `npm run cf-build`, deploy `npm run cf-deploy` |
| Schedules | Actions cron 05:23 daily stats, */6 rebuild, Mondays pictures | Worker `recomp-cron` (apps/cron, deployed) cron `23 5,11,17,23 * * *` → Workers Builds deploy hook (secret DEPLOY_HOOK) |
| Stats snapshots | committed to git daily (~250 KB/day) | R2 `recompsoftware-data/stats.tgz`; git copy frozen at cutover as fallback |
| Pictures (media.json + 922 thumbs, 18 MB) | committed to git by Actions on Mondays | R2 `media.tgz` + `media-stamp.txt`; git copy = baseline; new entries' thumbs may still be committed by hand |
| IndexNow | Actions, every run | deploy step, once a day (flag from the stats snapshot) |
| Fonts | fonts.googleapis.com | self-hosted woff2 in public/fonts (latin + latin-ext), src/styles/fonts.css. Re-make: fetch the old css2 URL with a Chrome User-Agent, keep the latin + latin-ext blocks, download each woff2 into public/fonts |
| Other DNS | A/AAAA apex + www = Workers custom domains (proxied), no CAA/DMARC | unchanged |
| Google pieces | Search Console meta tag (Base.astro), GA4 G-VB7864XCBM, /submit/ → GitHub issues | stay by design; checked live 2026-10-19 |
| Secrets | GH secrets CLOUDFLARE_API_TOKEN/ACCOUNT_ID, github.token | Builds' own API token (has R2 edit) + build secret GITHUB_TOKEN (fine-grained, public read-only) |

How it works: `scripts/cf/build.mjs` pulls stats/media from R2 (merged over git: media.json keeps git-only keys, latest.json keeps the newer date, so hand-committed entries/thumbs survive) → snapshot if today's is missing → Monday picture refresh (only in a build without a snapshot, so the 11:23 run) → `npm run build` → pushes changed sets back → flags IndexNow. `scripts/cf/data.mjs pull|push [stats] [media]` works locally with wrangler's login (`npm run cf-build` = the full CI build on this machine). Without GITHUB_TOKEN or R2 the build still works on the git data.

Steps:
1. [done] R2 bucket, seeded from git (checked 2026-10-19: 1009 media entries + 923 thumbs, stats through 10-19); recomp-cron deployed (inert without DEPLOY_HOOK); cf-build/cf-deploy scripts; fonts self-hosted; site.yml gated on repo variable CF_BUILDS.
2. [owner — wrangler OAuth gets "Authentication error" on the Builds API and Claude in Chrome was not connected on 2026-10-19] Dashboard → Workers & Pages → recompsoftware → Settings → Builds → Connect GitHub `andrewnakas/recompsoftware` (authorise the Cloudflare GitHub app), branch main, root `apps/web`, build `npm run cf-build`, deploy `npm run cf-deploy`, API token "Create new", build secret GITHUB_TOKEN. Then Deploy Hooks → create one for main.
3. [agent] `cd apps/cron && npx wrangler@4 secret put DEPLOY_HOOK` (owner pastes the URL, or gives it to me); watch one push build + one hook build go green.
4. [agent] Cutover: `gh variable set CF_BUILDS --body on` → Actions stops scheduling/deploying (PR checks only). Then remove GH secrets CLOUDFLARE_*; later delete site.yml schedule entirely.
5. [owner] Email: decide forwarding → CF Email Routing (verify destination address) or drop MX/SPF. Before step 6.
6. [owner, from 2026-12-14] Namecheap: unlock domain, get EPP/auth code, turn off WhoisGuard if it blocks; CF dashboard → Domain Registration → Transfer, pay 1 year (~at-cost .com), approve the Namecheap transfer email. NS are already CF, so no DNS change and no downtime.
7. [optional] www → apex 301 (Redirect Rule; needs zone rules scope) — today both serve 200 with canonical to apex.

## Discord rules
Owner's own logged-in Chrome, read-only, human pace, only when a sweep is started. Nothing from members-only channels published verbatim or attributed; public stories cite public links.

## Live (2026-10-14)
- recompsoftware.com + www on Cloudflare Workers static assets. GitHub Actions (secrets CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID set) snapshots stats daily 05:23 UTC, rebuilds/deploys every 6 h, pings Bing IndexNow. First manual run 38526184109 green.
- Google Search Console: URL-prefix property https://recompsoftware.com/ verified by meta tag (Base.astro; do not remove), sitemap submitted (427 pages). Property is in the Google account signed in to Chrome.

## Owner to-do (old)
- Cloudflare: add both zones; Namecheap nameservers → Cloudflare; Pages project `recompsoftware`; custom domain; www → apex.
- GitHub: `andrewnakas/recompsoftware` (public), secrets CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID.
- GA4 property → set `PUBLIC_GA_ID` in the Pages build env / workflow.

## Log
- 2026-10-13: scaffold, all v1 pages, validate/fetch-stats/sweep scripts, CI workflow. First Discord sweep (REA, ArtCraft). First news (Xbox Labs, FigCraft, Smash recomp, GoldenEye 100%). Catalogue research done: 299 projects (170 games, 36 apps, 27 os, 28 preservation, 38 tools), 50 history events, lineage. 408 pages build, 0 errors; phone layout checked headlessly (`node scripts/shots.mjs` → .cache/shots/sheet.png). Local commit 98e0b6d.
- Open: 11 owner clean-room builds run the retail program on EmulatorJS (DK64, Conker, BT, MP1-3, Yoshi, 1080, Stadium 2, Wave Race, SMB) — notes say so; owner to decide if they belong on the Play shelf. Star deltas need 7 days of snapshots (fine-grained PAT can't read stargazer dates). 8 history/lineage slugs lack entries (mame, doom, quake, quake-3, openrct2, rt64, zapd).
- 2026-10-14: GA4 live (G-VB7864XCBM, default in Base.astro). Owner: the 11 retail-program clean rooms stay on the Play shelf. Catalogue grown 317 → 1572 (games 869, tools 421, os 97, preservation 130, apps 55):
  - `scripts/intel/harvest.mjs` gathers candidates from GitHub searches and scene lists (2,470 at 25+ stars), written to `.cache/harvest.json`.
  - `enrich.mjs` adds latest release, the README head and AI signals (CLAUDE.md/AGENTS.md, README wording).
  - 8 write-up agents applied `.cache/new/BRIEF.md`.
  - `merge-new.mjs` appends the results and skips repos already tracked.
  - Hand review dropped retail-text/unidentified/DRM-adjacent entries and duplicate mirrors, and relabelled 18 entries from README AI statements.
  - Provenance rule: CLAUDE.md/AGENTS.md or a README statement → ai-assisted; "almost entirely AI" → ai-generated; repo created before 2023 → human-led; explicit no-AI policy → human-led; otherwise unknown.
  - The 10+ star round-2 pool (`.cache/harvest-r2.json`) is unreviewed. Next growth: run the same pipeline on it.
- 2026-10-15: GA4 = property "RecompSoftware" (account ChessGPT, a410684060p558977824). Week 1: 121 sessions, ~50% Google organic, top landings /, /recompiled-games-list, /p/ps2-web-recomp. Shipped: Download button (download_click), console list pages on /platforms/<slug>/ (normalize-platforms.mjs + _redirects), ConsoleStrip, news sweep (decomp.dev sunset, r/emulation recomp rule), +letsgo-recomp, +halo-64, r/recomps in feeds. Fixed: gtag was not global, so no custom click event had ever reached GA. Open: mark play_click/download_click as key events once they appear in GA; owner merges decompgames#4 + aimashups#16 (footer links).

## 2026-10-17/18: "make it amazing" pass (deployed, commit 42fc72c)
- Covers: scripts/fetch-media.mjs → data/media.json + public/thumbs (899 of ~2,218 repos; CI refreshes Mondays). Cover.astro falls back to platform-hued tiles.
- Home hero mosaic + "Just shipped" ticker; project page header image + sparkline; trending growth from data/stats snapshots (works before 7 days exist).
- Lineage: scripts/derive-lineage.mjs → data/lineage-derived.json (run by hand after harvests); force-laid SVG graph.
- Catalogue 1,574 → 2,232; news 8 → 33; /submit/ + issue templates (submit-project, correction).
- OG cards now JPEG with the project picture.
- Open calls for owner: win7-dwm-decomp (MS source sensitivity), live-service server emulators (runuo etc.), umk3-ios-decomp ai-generated vs ai-assisted, twisted-metal/driveclub provenance unknown.
- Build is now ~2,580 pages / ~7 min; run it detached (RAM pressure killed one run).
- 2026-10-19 (hosting move, E:\recomp-hub): reviewed the earlier uncommitted move edits; fixed scripts/cf/data.mjs pull to merge instead of overwrite (R2 would have reverted hand-added media/stats); verified a full local build (2,621 pages; Search Console tag, GA4, 27 _redirects, IndexNow key, self-hosted fonts, no fonts.googleapis left); committed 8d6739d. Builds connection, deploy hook and GITHUB_TOKEN secret wait on the owner (step 2), then the agent does steps 3-4.

## Progress tracker (built 2026-10-23)
/progress/ page + % bars on cards/tables + history chart on project pages + platform leaderboards + home "Decomp progress this week" strip.
- `scripts/fetch-progress.mjs` (daily, after fetch-stats, in site.yml and scripts/cf/build.mjs; data/progress rides in the R2 `stats` set). Sources best first: ByteMatch list API -> decomp.dev per-project JSON -> frogress (data/progress/frogress-map.json) -> the repo's own `*_report` Actions artifact (needs a token) -> README badges -> hand `progress`. `--discover` asks decomp.dev about every decomp repo (run it now and then; daily runs only ask repos known to be there).
- Owner rule (2026-10-23): everyone with progress gets a bar + chart, but only ranked sources (ByteMatch, decomp.dev, frogress = maintainer opted in) go on movers, leaderboards and milestones. `progressOptOut: true` on an entry removes it everywhere.
- 2026-10-23 evening: 87 ByteMatch projects added to the catalogue (batches 27-29; 12 rejected), OpenRAC repo URLs updated after renames; progress on ~275 repos, ByteMatch 88. `data/progress/site-map.json` reads the progress CSVs projects publish themselves (zelda64.dev OoT/MM/TMC, papermar.io, SAT-R) for full history back to 2020. ByteMatch entries under an old repo name are resolved through GitHub's rename redirect (cached in scan.json as `~owner/repo`).
- Traps: a README can carry several badges (sat-r/sa2: SA1 first): the fetcher prefers the one named after the repo, then matching ones. README badges copied from templates (three repos carried tww's frogress badge): shared badge URLs are dropped, frogress badges map only when the slug looks like the repo. decomp.dev has no index (projects.json = 410) and could vanish: last values are kept on failure.
- Leads: `.cache/progress-unmatched.txt` after each run lists ByteMatch projects not in the catalogue (the rest are deliberate rejects) -> harvest -> enrich -> write-up (BRIEF, paths now E:) -> merge-new.
- Checked 2026-10-23: the Actions `github.token` CAN download other public repos' artifacts (HTTP 200 via a throwaway workflow), so CI needs no extra secret. nightly.link refuses these artifacts, don't use it.

## GA + Search Console review (2026-10-23, plan C:\Users\andre\.claude\plans\mighty-greeting-rivest.md)
- GA 28 d to 10-22: 14,649 sessions, 12.5k users; 10-09..15 = 892 sessions vs 10-16..22 = 13,834 (sustained, ~2.2k/day by 10-22). google 8,342, direct 1,974 (40% engaged), bing 1,746, chatgpt 1,114 (best engaged), estadao.com.br 201 (Brazil = 20% of users). New 13k vs returning 1.3k; cohort retention <5%. /p/ landings 14-37 s. Events: download_click 2,193, repo_click 1,717, play_click 624, boot_start 623. `search` fired per keystroke (8,783 from 512 users).
- Search Console 28 d: 6k clicks, 91.7k impressions, CTR 6.5%, avg pos 6.7. Top: driveclub recomp 390/2,842, recomp 270/1,980, infamous recomp 105/497. Low CTR: allrecomps 73/2,677, pinyon shift 17/1,066, driveclub recomp github 15/840, black recomp 22/596, skate 2 recomp 17/353.
- Shipped in code (local): search event debounced once per term (Catalog.astro); /p/ titles now "<name>: <game> PC recomp, download & source"; release age + "Get new releases by RSS" (repo releases.atom, watch_click) + "More like this" (related_click) above the fold on /p/; /releases.xml site-wide release feed (head link + footer); home "N new since your last visit" (localStorage); recompiled list cross-links; llms.txt key pages.
- GA admin done 2026-10-23 (owner approved): key events download_click + play_click; event dimensions Item (item) + Search term (search_term). Pushed ab130cf.
- Re-read ~10-30: /progress/ (4 views on launch day), /p/ engagement, returning share, CTR of the low-CTR queries after the title change.

## Next session (owner, 2026-10-23)
Use Google Analytics (GA4 property p558977824, read through the owner's Chrome) to understand how people use the site, then propose changes for retention, growth and traffic. Baselines and the tracked events (play_click, download_click, repo_click, correction_click; no key events marked yet) are in the "Live" notes above. Measure what /progress/ (launched 2026-10-23) brings.

## Previous next-session (owner, 2026-10-22, done 2026-10-23: see Progress tracker)
Build the most comprehensive public decomp/recomp progress tracker (bytematch/decomp.dev-style, tracking everything): progress sources per entry (objdiff report.json, progress JSON, badges), daily progress snapshots, % bars, progress charts, movers board, milestones. decomp.dev is sunsetting.

## Search Console fixes + header search (2026-10-26, d5b5721)
- Diagnosis: clicks peaked 10-19 (1,451/day) and slid to 804 on 10-24, but avg position held 6.5-6.9: the Driveclub-recomp news spike faded (355 -> 169 clicks per 3 days), not a ranking loss. GA week 10-19..25 = 14,439 sessions vs 5,625 the week before. Home engagement 14 s, /p/ 12-19 s.
- Indexing: 1.83K indexed, 834 "Discovered - not indexed" (never crawled: crawl budget of a 2-week-old domain; crawl rate fell from ~2K/day to ~400/day after 10-18), 20 crawled-not-indexed, 4 x 404.
- Fixed: 404s (tool-only platforms Ethereum/UEFI/TI-84 linked to platform pages that are never built -> no link + 301 to /tools/; /p/skate3-cleanroom -> /game/skate-3/), sitemap lastmod on /p/, BreadcrumbList + WebSite schema, global header search (/search.json, "/" shortcut, search + search_select events).
- Cloudflare (owner logged in, done in dashboard): Always Use HTTPS ON (http served 200 before = GSC "non-HTTPS"), Redirect Rule www -> apex 301 with query string (www served full duplicates).
- GSC: sitemap resubmitted, 404 "Validate fix" started, Request indexing for /decompiled-games-list/, /game/super-mario-64/, /game/goldeneye-007/, /p/2ship2harkinian/, /p/dk64-recompiled/, /history/ (quota ~10/day; do more of the not-indexed /game/ hubs next time).
- Re-check ~11-02: discovered-not-indexed count, crawl rate, Breadcrumbs enhancement report, header search usage (search event item=header).

## Sweep 2026-11-04 (+104 projects, issues #20-23)
- Submissions merged: GTA V Recomp (owner), Fracture Recomp (#22), Naruto: Clash of Ninja recomp (#21), Parasite Eve HD Remaster (#20, progress page only, no source/builds yet: re-check the HD pack when it ships), Saints Row Reborn (#23).
- New optional entry field `image` (maintainer-chosen cover; fetch-media uses it over social preview / README image, media kind `chosen`). Set on infamous-reborn, darksiders-ii-reborn, saints-row-reborn per #23.
- Sweep: sweep.mjs (119 leads) + harvest/enrich -> 129 untracked candidates created since 10-20 + GA4 zero-hit search "uncharted" -> 5 vetting agents (brief: .cache/new/BRIEF.md; tree + every asset of the latest 2 releases listed). +99 merged, ~25 rejected.
- Notable rejects (hosted IP): RE5 Android (retail exe in Git LFS), MostWanted/ShaolinMonks Android (AES-encrypted retail XBE in ci/), MGS2 Android (original game .so in APK), xenon-emu (Xbox 360 schematics), pokeheartgold-single-screen (extracted ROM fs), pes2017 (game shader microcode cache), gta4-ps5 + Midnight Club 3 + DS Kart (game music/footage), Grandia3 + Haunting Ground + DBZ BT4 (upscaled/HD game textures), rrt2 (game text), Minotaur (bundles Llamasoft games), BLACK-XBEMultiplayer (binary-only + assets).
- Owner decision 2026-11-04: inherited scene SDK/driver binaries (Vita GPU .suprx) and community decryption keys are not a reject reason by themselves ("touchy because of ps2"): ps2recomp stays, zoe-recompiled and project-nativ added. Covered instead by /terms/ (projects are responsible for their own work), /privacy/ and /takedown/ (DMCA notice checklist + .github/ISSUE_TEMPLATE/takedown.yml). Game files/assets/retail game executables stay hard rejects. Top Spin 4 Recomp still out (unattributed achievement.wav).
- Legal contact: apps/web/src/lib/legal.ts LEGAL_EMAIL is null (GitHub form only). Owner: pick an address (e.g. dmca@ via CF Email Routing) and consider registering a DMCA designated agent with the US Copyright Office (copyright.gov/dmca-directory) for safe harbor.
- Kept but borderline: demons-souls-recomp (patch context lines of lifted code), conker-recomped-reloaded (fork the upstream author objects to), angry-birds-re-hatched (SteamGridDB key art), openorbit (server data tables from the client), downhill-revived / project-helghast / project-pyrrhus (one Inno installer each not listable; same payload as listed zips).
- GA4: property is on Chrome's 2nd Google account (`?authuser=1`). Week to 11-03: 8.1K sessions (+32%), but Singapore 1.5K users (+448%) looks like bots. Top site searches (28 d): zelda, pokemon, gta, mario, god of war, sonic, uncharted (0 hits before today), call of duty. 80% of search events have search_term (not set): the param is missing on most events.
- Next leads: Supermedo/uncharted_pc (~2.2k stars, second TNDC port) not vetted yet.
- Round 2 (same day): Reddit posts resolved to repos (Reddit .json/old.reddit now 403/login for scripts; the sweep's Atom feeds still work, so ties were by title/description match, not by post link) + leads found along the way: +32 (batches 97-100) incl. Supermedo/bloodborne_pc (5.1k stars), Supermedo/uncharted_pc, Sonic '06, PokePark Wiicompiled, Superman Returns, 007 AUF, Pilotwings Resort, HP1-3 (Barthes forks), FM2/PGR4 ReGPU. Upstreams of forks queued as batch 101 (deadinside28/bloodborne_pc, MiddleDucky HP-*-Xbox-Recomp).
- Rejects round 2: Star Ocean 5 PS4RT (official key art + likely ripped menu sounds), Neguchads Castlevania CoD (project Drive folder of converted PS2 assets: 4K textures, PT-BR dub), Dissidia 012 (Inno Setup 7 installers only, unlistable: retry with newer innoextract), SlyGuy23 Agent Under Fire (bundled 4x texture pack). Untied, not listed: two Castlevania CoD posts, Nimbus Project (closed source).
- Owner decision 2026-11-04 (was open): AMD FSR4 INT8 weights/shaders from AMD's accidental FidelityFX SDK release ship in Supermedo/bloodborne_pc and both Uncharted ports (upstream bbport does not ship them). Site rule says "no leaked source"; owner: keep listed as inherited third-party SDK (borderline).

## Store (2026-11-05): /store/, Stripe Checkout + Printify
- Products: scripts/store/setup.mjs (--plan / --create [--update] / --sync) on Printify API shop 29613567 ("My new store", custom_integration). Token: ~/.printify_token (owner's, local only). 7 products: battle station tee, CRT wall tee, lockup tee ($30), hoodie ($50), 10-sticker sheet ($15), 4-sticker sheet ($8), mug ($20). Art: scripts/store/art/render.py (VT323, OFL); shirt renders: Blender 4.5 scripts/store/scene/scene.py + compose.py.
- Checkout: apps/web/worker.js (run_worker_first /api/*). Prices only from data/store.json. Items keyed product slug + variant id (same blank = same variant ids). Webhook: Stripe event destination "recompsoftware-store" (snapshot, checkout.session.completed) on the Stripe account "Recomp Software" (acct_1UYLLVCVZ48M27gE). Test-mode events create Printify drafts only; live-mode events are sent to production.
- Worker secrets set (owner pasted via pbpaste): STRIPE_SECRET_KEY (sk_test), STRIPE_WEBHOOK_SECRET (test endpoint), PRINTIFY_TOKEN.
- LIVE 2026-11-05: Recomp Software activated (details reused from the owner's Drop Warp account; descriptor RECOMPSOFTWARE.COM / RECOMP; category Clothing and accessories; Radar Lite; Tax monitoring on, no registrations; Climate off). Live webhook "recompsoftware-store-live" (completed + async_payment_succeeded). STRIPE_SECRET_KEY = restricted key "recompsoftware-store-worker" (Checkout Sessions, Prices, Products, Shipping Rates: write only); STRIPE_WEBHOOK_SECRET = live endpoint (rolled after being pasted in chat). Live cs_live_ session creation verified. The sandbox webhook secret is no longer on the worker, so sandbox test deliveries now fail signature: disable that destination or keep a separate preview worker for testing.
- STRIPE_TAX var is "off": turn "on" only after adding Stripe Tax registrations.
- Previously: deployed in test mode only. Checkout session creation verified live (cs_test). End-to-end test purchase NOT yet confirmed (owner's attempts didn't reach Stripe; Link checkbox / extensions suspected).
- Go-live (owner): Stripe "Verify your business" on Recomp Software -> agent creates live webhook -> owner pbpastes sk_live + live whsec into the two secrets -> Printify billing method -> order samples (esp. 10-sticker sheet: multiple stickers per die-cut slot unverified).
- WARNING: another session (finish-scam-altman-v4-and-lasthumandev) uses the SAME Printify API shop and made a test payment through the Recomp Software Stripe account (LHD-* orders, "LAST HUMAN DEV" products). Owner to move LastHumanDev to its own Stripe account + Printify API store. worker.js ignores events without a Recomp cart.

## Sweep 2026-11-11 (+67 projects, Switch 2 wave, issues #24-41)
- sweep.mjs (115 leads) + GitHub Switch 2 searches + Reddit posts resolved by name + 18 open issues -> 7 vetting agents (batches 102-108, archived in .cache/new/merged-2026-11-11/). +67 merged (games 56, tools 8, preservation 2, apps 1). Catalogue 2,566 -> 2,633. Switch 2 entries 2 -> 13 plus 4 Switch/Switch 2 recompilers (scarletnx, switch2recomp, switch2mac, droidplay-core).
- News: Switch 2 recomp wave roundup, Hookshot 2.1, NX2navi 0.7.
- Corrections: nio2so human-led + logo (#29), psychonauts-decomp human-led (#26), killzone-recomp archived -> killzone-recomp-extended (#36), shaolin-monks-recomp repo renamed to OAleex/OpenShao.
- Rejects (hosted IP): S2Arm (Switch system fonts in Windows zip), The Darkness Recomp (repacked game archive GameContext_Create.pc.xdf + menu registry), 13 Sentinels (title text cut from game textures), DS Kart (still ships 51 MB gameplay mp4), DOA4 Online (commits ReXGlue-generated game C++), G-Police Recommissioned (traced HUD textures/fonts), GHClassic (GH2 textures + box scans), SRW64 (AI-upscaled battle art pack, #28), Tanks.swf (original swf committed, #40), Invaders (MAME ROM set committed, #41), DSperate (retail save state), Demolition Racer (#25, patched retail exe on PCGW, unverifiable: CF 403). Out of scope: PaintCraft, nfsu2-decomp scaffold, TNRP still closed source.
- HELD for owner (files in .cache/new/held-*.json, vetted clean otherwise): openbfme (launcher downloads full BFME games from a third-party service), ys-recomp (ships filled font/SFX .bin, maybe disc audio), space-animals-recomp (6 gameplay mp4s in launcher, DS Kart precedent), bomberman-online-recomp (ships ~180 MB generated game C++, DOA4 precedent), shinobi-ps2-recomp (launcher music looks like an unattributed third-party cover), road-sdl2-rash (binaries only, source "coming soon").
- Social sweep: Instagram useless ("recomp" = fitness). TikTok only reposts known projects. X is where Switch 2 news breaks first.

## 2026-11-12: Search Console linked + support nudge
- GA4 <-> Search Console linked (URL-prefix https://recompsoftware.com/, stream recompSoftware). Queries appear under Reports > Search Console after ~48 h. GA4 now opens with ?authuser=1.
- Baseline before the nudge (GA4, 28 days to 2026-11-11): 33.9K users, 6,274 download_click, 61 store_cta (53 users), 11 store_add (2 users), 0 begin_checkout; Printify: 0 real orders.
- components/SupportNudge.astro (in Base): after a download_click, a dismissible bottom-right card ("Enjoy <project>! ... a <product> ($N) helps keep it that way") with a random product photo (stickers-10, the two tees, mug). Once per 14 days per browser (localStorage nudge-at), never if storage is blocked. Events: store_nudge item shown/dismissed; store_cta item download-nudge:<slug>.
- Download button now opens GitHub in a new tab (target=_blank) so the card is there when people come back.
- Footer: one-line "free, ad-free and checked by hand. Support it with a tee or stickers" (store_cta item footer).
- Check in ~2 weeks: store_nudge shown vs store_cta download-nudge:* clicks vs begin_checkout.

## 2026-11-13: SEO recovery pass (commit 0fc8e34)
- Search Console: clicks ~1,300/day Oct 19-23 -> ~300/day from Oct 25. Week Oct 18-24 vs Nov 4-10: clicks 7.86K -> 2.08K, impressions 117K -> 9.75K. Homepage grew (635 -> 2,073); /p/ pages lost almost everything. Index: 286 indexed, 1,730 "Crawled - currently not indexed", 709 "Discovered - not indexed". No manual action. Diagnosis: thin templated pages (median summary 124 chars) after the catalogue grew fast.
- New optional `about` field (300-2600 chars, plain text, no links/markdown, ROM-extension check) + `aboutChecked` date; rendered as "About <name>" on /p/. Written for 94 of the top 100 pages by 90-day clicks (.cache/seo/top-pages.txt; brief .cache/seo/BRIEF.md; merge with scripts/intel/merge-about.mjs).
- `indexable(p)` in lib/data.ts (release, stats release, playable, progress, >=100 stars, or about). Others get noindex and are left out of sitemap.xml: 1,858 indexable, 775 noindex. They stay on the site and in search/listings.
- Hookshot: NotRexed account 404 since ~12:30 GMT 2026-11-13 (SkyboundTotk too); summary notes it, news card added. Cause unconfirmed (no DMCA repo entry yet).
- Also gone, NOT yet marked: sky-recomp, super-mario-wonder-recomp, infamous-2-recomp; lego-batman-mac-decomp repo empty.
- Stale data reported by writers, NOT applied: ngbrecomp (64 releases, still wip), unicorn-overlord-pc method, recompia parent = pokopia-native, mlss-decomp ~matching, sm2-recomp no code, nfsug/reach-re target prototype/debug builds, pokebw2-decomp 100%.
- Next: request indexing for top pages in Search Console (~10/day), add Bing Webmaster Tools (Bing ~2.6K sessions/week), write more `about` texts down the click list, re-check index coverage in ~2 weeks.

## 2026-11-15/16: issues #42-46 + held entries decided
- Fixes: opentricky is the original Xbox SSX Tricky (was PS2), v0.1.6 (#45); nakagawa-recomp v0.0.3, website, fork note + lineage fork-of psp-recompilation-project (#42).
- Added (+4, catalogue 2,637): inkypaint (#44; Splatoon 3 ScarletNX fork, self-hosted at git.doughston.dev after its GitHub repo went 404 ~2026-11-07, no stats since non-GitHub; Raiders only reaches title screen so no separate entry), pdt-recompile (#46; devMiyax's closed-source Panzer Dragoon trilogy builder, zip has no game data, provenance unknown), psp-recompilation-project (sal063, tools), road-sdl2-rash (binaries only, no game data, source promised).
- Held entries rejected on re-check 2026-11-15: openbfme (launcher installs ~8.6 GB of retail BFME files from bfmeladder.com, on by default), ys-recomp (v1.0 ships menu_font.bin/launcher_sfx.bin extracted from the game), space-animals-recomp (v1.1.0 release still has 6 gameplay mp4s), bomberman-online-recomp (#31/#32; releases bundle ~177 MB generated game C++ in prebuilt-game/gen/, CI pulls retail 1ST_READ.BIN from a private repo), shinobi-ps2-recomp (v0.4.0 ships a scanned retail manual PDF; author's linked HD texture pack is upscaled game textures). Archived in .cache/new/merged-2026-11-16/.

## 2026-11-27: GTA 6 on PC tracker + issues #47-#59 (PR #60)
- /gta-6-pc/ (data/gta6.json, every fact sourced; research brief was a scratchpad report). GTA VI shipped 2026-11-19 on PS5/Xbox Series only; no PC version announced. Editorial rule: the GTA VI PC projects (Leonida, VIctory, XCL, forks) run only the LEAKED Xbox build 1.0.2.1, so they are reported with press/DMCA sources but never linked or catalogued; PS5 emulators are linked. Take-Two DMCA'd Leonida + 3,007 repos on 11-24. Linked from home (feature block, event feature_click), footer, GTA game hubs, sitemap, llms.txt. Update the JSON as news moves (PC announcement, more DMCAs).
- Added: lostodyssey-steprant-android (#47), refrozen (#56), fm4-recomp-retronative (#57), drig-race-driver (#59, progressOptOut), albw-decomp-ai (upstream of #54), xrc (WhiteRecomp's recompiler). Lineage: steprant fork-of lostodyssey-recomp, refrozen inspired-by recarbon, fm4-recomp-retronative uses-tool rexglue. Batches in .cache/new/merged-2026-11-27/.
- Rejected (game data): ShadowRecomp #48 (resources submodule = extracted UI textures), HyperToken #53 (36 MB RAM dump + VU microcode dumps), albw-native #54 (release binaries embed .rodata/.data), nfs-undercover-mac #55 (texture archives, ripped models). HELD for owner (ship generated game C source, DOA4/Bomberman precedent): whiterecomp #51, icftd-recomp #52 (.cache/new/merged-2026-11-27/held-111-generated-code.json). Draft issue replies wait for owner OK.
- Fixed: nv-rs = one-dev Rust rewrite, v1.0.1 released (#50, news); recarbon Xbox 360 v0.1.6 ai-assisted (#58); lostodyssey-recomp v1.2.0; ps2-native-recomp v0.0.5.
- fetch-stats: repos with only pre-releases now get the newest pre-release (flag `pre`; no status/indexable flip). /p/ titles: non-PC-only static recomps say Mac/iOS/Android/Switch/browser recomp (54 pages) + ~11 ports; nothing else changed.
- Leads not vetted: i2kiselev/fm4-static-recomp (203 stars, FM4 Recomp's base).
- Testing on the 8 GB Mac: skip the full build (CI does it, ~16 min); a fixture build (RECOMP_DATA = dir with a subset of data/projects + symlinks to the other data) takes 12 s under `heavy`.

## 2026-12-05: news + GTA 6 refresh, sweep (+65), repo upkeep (branch update/2026-12-05)
- GTA 6 page (data/gta6.json): Take-Two's 21 notices on 12-01/12-03 (VIctory, XCL, Leonida continuation; ~13,900 repos since 11-24), their "commercial release" wording (not an announcement), patch 01.003.000/1.0.3.0, decrypted PS5 dump, Flare/Bitdefender/AIR malware reports, Xbox Remote Play confirmed (now "works"), Leonida Legacy shutdown (arrest claim = rumour). Research report: scratchpad gta6-update.md (session only). PS Plus PC app closes 12-10: reword that "ways" line after it happens.
- News +17: Bandai Namco DMCA (AC6/ACX recomps, Rage Racer, Tekken 6), Activision (KisakCOD) + MGAME (OpenKO), Hookshot back as ItsNotRexed/Hookshot, Take-Two GTA VI wave, Marathon 1.0.1, NGB 1.1, Soulcalibur II 1.0, Twin Snakes, Red Two/Three, SMRPG, Regaliant, SA1 decomp RC, Stunt Race FX 1.0, Skate 3 2.1, ReXGlue 0.13, TotK 0.5.2, DKB 0.5.3.
- Sweep: sweep.mjs --days 24 (59 leads) + GitHub `created:>=2026-11-11` searches (98 more) + scene-research leads -> brief .cache/new/BRIEF.md (rewritten: release archives are listed on nakas-1080 with ~/vet-2026-12-05/vet.py, never downloaded on this Mac; rule 2 generated-source reject; rule 4 GTA VI leaked build out of scope). Batches 113-121 in .cache/new/merged-2026-12-05/. Held/dropped: held-2026-12-05.json (halo-3 port: leak-derived symbols; mk7recomp: Nintendo 3DS client cert+key; gta-stories-recompiled: gameplay mp4s; switchunative: thin fork -> peanuts-native added; steaminrust: out of scope; xenosaga-ep1-port folded into xenosaga-trilogy-port).
- Upkeep: GitHub renames applied to 45 entries (latest.json got alias keys so stats survive until the next snapshot); 78 patches for 404/451/archived repos (DMCA -> archived + dmca tag; gone -> archived + "offline since"; moved: hookshot, crackdown-recomp-unowa, sfa3max-decomp (now a3mx), horizon-rust (GitLab), reone (modawan), 18 liolu DS decomps -> liolu/All-nds-decomp-games folders). Duplicates removed with 301s: umk3-ios-recomp -> umk3-ios-decomp, dragon-age-origins-recomp-2 -> dragon-age-origins-recomp. HISP method clean-room -> rewrite (#62). PLATFORM_SHORT gained PlayStation 5 -> PS5 (new platform from Regaliant/Saros).
- Owner decisions open: (1) #51/#52 were answered "added" on 11-28 but WhiteRecomp/icftd were never merged (held file .cache/new/merged-2026-11-27/held-111-generated-code.json); if generated game source is now OK, the 12-05 rule-2 rejects (burnout3-native, GT4 ReGPU, WCW #63, catherinefullbody, AlbaRecomp) need a second look. (2) Existing entries now hosting game-derived files: silent-hill-decomp-pc-port (sh1pc commits CHARA/*.glb + disc title TIMs), openprey (openPR06 commits retail map collision + recaptured loading screens), openko (README: started from the leaked source). (3) Issue replies drafted for #61-#64 (scratchpad issue-replies.md, session only; copy below in the PR/summary).
- Trend notes: AI-related privacy moves (decomp.dev sunset, xenogears-decomp to private Codeberg, Metroid Prime decomp + Metaforce gone 10-22); Switch recomp repos/accounts vanished 11-12..14 without DMCA (Hookshot, Crackdown returned elsewhere); PS5 relinking (AnyPS5 63k stars, Regaliant, Saros) is the new wave; lots of "vibecoded" recomps with prebuilt exes carrying recompiled code.
- Leads not vetted: Longshot (git.magicbean.dev, Hookshot fork, base of project-relink/ps5-longshot/wondershot), dotGrx/WCW-Mayhem-RECOMP, gibbo101/ra2-decomp, OpenThievius extra repos, Re3DX+ (Allannn-sudo), the Nintendo November Switch-emulator DMCAs (citron-neo, Ryubing compat, Picofly) as a possible emulation story.
