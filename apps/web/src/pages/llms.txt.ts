import { projects, CATEGORIES, METHOD_LABEL, PROVENANCE_LABEL } from '../lib/data';

export function GET() {
  const all = projects();
  const body = [
    '# Recomp (recompsoftware.com)',
    '> A tracker for decompilation, static recompilation, clean-room reimplementation and software preservation projects, with provenance labels and daily GitHub activity.',
    '',
    '## Key pages',
    '- [Recompiled games list](https://recompsoftware.com/recompiled-games-list/): every static recomp PC port',
    '- [Decompiled games list](https://recompsoftware.com/decompiled-games-list/): every game decompilation',
    '- [Project tracker](https://recompsoftware.com/progress/): searchable matched-code % for every decomp, with movers and milestones',
    '- [Platforms](https://recompsoftware.com/platforms/): full lists of decomps, recomps and PC ports per console',
    '- [Play in browser](https://recompsoftware.com/play/): builds that run in a web page',
    '- [Human-made decomps and recomps](https://recompsoftware.com/human-made-decomps-and-recomps/): every game project labelled human-led (made by people by their own account, or predating AI coding tools), by console, with the labelling rule and sources',
    '- [State of Recomps 2026](https://recompsoftware.com/state-of-recomps-2026/): year-in-review data on game decomps and recomps started in 2026: counts by year, month, console and type, self-described AI use, most-starred new projects, releases and takedowns (computed daily from the catalogue)',
    '- [GTA 6 on PC](https://recompsoftware.com/gta-6-pc/): official PC status of Grand Theft Auto VI, ways to play it on a PC today, PS5/Xbox emulation and recomp reality, and fake downloads to avoid (sourced, updated by hand)',
    '- [New releases (RSS)](https://recompsoftware.com/releases.xml)',
    '',
    ...CATEGORIES.flatMap((c) => [
      `## ${c.label}`,
      ...all.filter((p) => p.category === c.id).map((p) => `- [${p.name}](https://recompsoftware.com/p/${p.slug}/): ${METHOD_LABEL[p.method]}, ${PROVENANCE_LABEL[p.provenance]}, ${p.status}. ${p.summary}`),
      '',
    ]),
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
