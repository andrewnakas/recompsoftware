// Answer-first summary, shortlists and FAQ for the two big list pages (/recompiled-games-list/, /decompiled-games-list/).
// Those pages earn most of the site's Bing clicks and Copilot citations (2026-12), so they lead with dated facts an
// answer engine can quote, then the full table. Every sentence is computed from the catalogue at build time.
import { statsFor, statsDate, shortName, formatDate, type Project } from './data';

export type ListKind = 'recomp' | 'decomp';
export interface Faq { q: string; a: string }

const stars = (p: Project) => statsFor(p)?.stars ?? 0;
const byStars = (a: Project, b: Project) => stars(b) - stars(a);
export const releaseOf = (p: Project) => statsFor(p)?.release ?? p.latestRelease;
const PC = /windows|linux|mac|steam deck/i;
const join = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

export function listGuide(list: Project[], kind: ListKind) {
  const asOf = statsDate();
  const asOfText = asOf ? formatDate(asOf) : 'today';
  const released = list.filter((p) => releaseOf(p));
  const onPc = list.filter((p) => (p.status === 'released' || p.status === 'complete') && releaseOf(p) && p.targets.some((t) => PC.test(t))).sort(byStars);
  const finished = list.filter((p) => p.status === 'complete' || p.progress === 100).sort(byStars);
  const cutoff = Date.now() - 30 * 864e5;
  const recent = released.filter((p) => { const d = Date.parse(releaseOf(p)!.date ?? ''); return d && d >= cutoff; })
    .sort((a, b) => (releaseOf(b)!.date ?? '').localeCompare(releaseOf(a)!.date ?? ''));
  const consoles = [...new Set(list.map((p) => p.originalPlatform))];
  const top = consoles.map((c) => ({ c, n: list.filter((p) => p.originalPlatform === c).length })).sort((a, b) => b.n - a.n).slice(0, 5);
  const popular = [...list].sort(byStars).slice(0, 5);
  const noFiles = list.filter((p) => !p.needsOriginal).length;
  const playable = list.filter((p) => p.playable).length;
  const shortlist = kind === 'recomp' ? onPc : finished;
  const what = kind === 'recomp' ? 'recompiled game' : 'decompiled game';

  const summary = kind === 'recomp'
    ? `As of ${asOfText}, Recomp tracks ${plural(list.length, 'statically recompiled game')} from ${plural(consoles.length, 'platform')}. ${plural(released.length, 'project')} ${released.length === 1 ? 'has' : 'have'} a public release, and ${onPc.length.toLocaleString('en-US')} run natively on Windows, Linux or macOS today. The biggest groups are ${join(top.map((t) => `${shortName(t.c)} (${t.n})`))}. The most-starred are ${join(popular.map((p) => p.name))}.`
    : `As of ${asOfText}, Recomp tracks ${plural(list.length, 'game decompilation')} from ${plural(consoles.length, 'platform')}; ${finished.length.toLocaleString('en-US')} ${finished.length === 1 ? 'is' : 'are'} complete. The biggest groups are ${join(top.map((t) => `${shortName(t.c)} (${t.n})`))}. The most-starred are ${join(popular.map((p) => p.name))}.`;

  const faq: Faq[] = kind === 'recomp' ? [
    { q: 'What is a recompiled game?', a: 'A statically recompiled game is a native PC (or Mac, Linux, Android) build made by translating the original console machine code into C or C++ ahead of time and compiling it for the new system. Unlike an emulator, nothing translates the game\'s code while you play, so recomps usually run faster and can add widescreen, high frame rates and mods. Zelda 64: Recompiled and Unleashed Recompiled are well-known examples.' },
    { q: 'Which recompiled games can I play on PC right now?', a: onPc.length ? `${plural(onPc.length, 'recompiled game')} ${onPc.length === 1 ? 'has' : 'have'} a released native build for Windows, Linux or macOS as of ${asOfText}, including ${join(onPc.slice(0, 6).map((p) => p.name))}. The "Out now on PC" list on this page shows the most popular ones with their latest release; many are early versions, so check each project page for its status.` : `None has a finished native release yet as of ${asOfText}; the table shows how far each project has got.` },
    { q: 'Do I need the original game?', a: `${noFiles === 0 ? `Yes. Every one of the ${list.length.toLocaleString('en-US')} recomps here needs` : `Almost always: ${(list.length - noFiles).toLocaleString('en-US')} of the ${list.length.toLocaleString('en-US')} recomps here need`} data from a copy of the game you own; each project ships only its own code. Recomp never links to ROMs, ISOs or game files.${playable ? ` ${plural(playable, 'build')} can be played in the browser from this site.` : ''}` },
    { q: 'How many recompiled games are there?', a: `${list.length.toLocaleString('en-US')} as of ${asOfText}, counting every static recompilation of a game that Recomp has checked, from finished ports to early work in progress. ${plural(recent.length, 'project')} shipped a release in the last 30 days.` },
    { q: 'What is the difference between a recomp and a decomp?', a: 'A recomp translates the machine code mechanically, so it arrives quickly but the code is hard to read. A decomp rewrites the game as readable source code, which takes years but makes deep mods and new ports easy. See the decompiled games list for those.' },
  ] : [
    { q: 'What is a decompiled game?', a: 'A decompilation turns a game\'s machine code back into readable C or C++ source by hand and with tools. A matching decomp compiles back to a byte-for-byte copy of the original binary; once that is done, people build native PC ports, mods and fixes on top of it, as Ship of Harkinian did for Ocarina of Time.' },
    { q: 'Which game decompilations are complete?', a: finished.length ? `${plural(finished.length, 'decompilation')} ${finished.length === 1 ? 'is' : 'are'} complete as of ${asOfText}, including ${join(finished.slice(0, 6).map((p) => p.name))}.` : `None is marked complete yet as of ${asOfText}.` },
    { q: 'Can I play a decompiled game on PC?', a: 'Usually through a port built on the decomp rather than the decomp itself. The decomp project rebuilds the original console binary; separate PC ports then use its source. Project pages link the ports built on each decomp where we know them, and most ports need data from your own copy of the game.' },
    { q: 'How many decompiled games are there?', a: `${list.length.toLocaleString('en-US')} game decompilations as of ${asOfText}, from early starts to finished matching decomps, with daily progress for the ones that publish it.` },
    { q: 'What is the difference between a decomp and a recomp?', a: 'A decomp rewrites the game as readable source code, which takes years. A recomp translates the machine code mechanically into C/C++ and arrives much faster, but the result is hard to modify. See the recompiled games list for those.' },
  ];
  const schema = { '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
  return { summary, shortlist: shortlist.slice(0, 10), shortlistTotal: shortlist.length, recent: recent.slice(0, 10), recentTotal: recent.length, faq, schema, what };
}
