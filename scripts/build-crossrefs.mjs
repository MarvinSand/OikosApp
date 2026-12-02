// Erzeugt public/crossrefs/<BUCH>.json aus den OpenBible.info-Querverweisen
// (https://www.openbible.info/labs/cross-references/, CC BY 4.0).
// Aufruf: node scripts/build-crossrefs.mjs <cross_references.txt>
// Eingabe: TSV "From Verse<TAB>To Verse<TAB>Votes" (z. B. "Gen.1.1  Prov.8.22-Prov.8.30  59").
// Ausgabe je Quellbuch: { "<Kapitel>:<Vers>": ["JHN.1.1", "PRO.8.22-30", …] } – nach Stimmen sortiert,
// nur Verweise mit positiver Stimmenzahl, max. MAX_PER_VERSE je Vers.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const MAX_PER_VERSE = 25
const USFM = {
  Gen: 'GEN', Exod: 'EXO', Lev: 'LEV', Num: 'NUM', Deut: 'DEU', Josh: 'JOS', Judg: 'JDG', Ruth: 'RUT',
  '1Sam': '1SA', '2Sam': '2SA', '1Kgs': '1KI', '2Kgs': '2KI', '1Chr': '1CH', '2Chr': '2CH', Ezra: 'EZR',
  Neh: 'NEH', Esth: 'EST', Job: 'JOB', Ps: 'PSA', Prov: 'PRO', Eccl: 'ECC', Song: 'SNG', Isa: 'ISA',
  Jer: 'JER', Lam: 'LAM', Ezek: 'EZK', Dan: 'DAN', Hos: 'HOS', Joel: 'JOL', Amos: 'AMO', Obad: 'OBA',
  Jonah: 'JON', Mic: 'MIC', Nah: 'NAM', Hab: 'HAB', Zeph: 'ZEP', Hag: 'HAG', Zech: 'ZEC', Mal: 'MAL',
  Matt: 'MAT', Mark: 'MRK', Luke: 'LUK', John: 'JHN', Acts: 'ACT', Rom: 'ROM', '1Cor': '1CO', '2Cor': '2CO',
  Gal: 'GAL', Eph: 'EPH', Phil: 'PHP', Col: 'COL', '1Thess': '1TH', '2Thess': '2TH', '1Tim': '1TI',
  '2Tim': '2TI', Titus: 'TIT', Phlm: 'PHM', Heb: 'HEB', Jas: 'JAS', '1Pet': '1PE', '2Pet': '2PE',
  '1John': '1JN', '2John': '2JN', '3John': '3JN', Jude: 'JUD', Rev: 'REV',
}

function parse(ref) {
  const m = ref.match(/^(\w+)\.(\d+)\.(\d+)$/)
  if (!m || !USFM[m[1]]) return null
  return { book: USFM[m[1]], ch: +m[2], v: +m[3] }
}

const file = process.argv[2]
if (!file) { console.error('Usage: node scripts/build-crossrefs.mjs <cross_references.txt>'); process.exit(1) }

const byBook = {}
let kept = 0
for (const line of readFileSync(file, 'utf8').split('\n')) {
  const [from, to, votesRaw] = line.split('\t')
  const votes = parseInt(votesRaw, 10)
  if (!from || !to || !(votes > 0)) continue
  const f = parse(from)
  if (!f) continue
  const [toA, toB] = to.split('-')
  const a = parse(toA)
  if (!a) continue
  const b = toB ? parse(toB) : null
  // Bereiche nur im selben Kapitel; sonst nur der erste Vers.
  const value = b && b.book === a.book && b.ch === a.ch && b.v > a.v ? `${a.book}.${a.ch}.${a.v}-${b.v}` : `${a.book}.${a.ch}.${a.v}`
  ;((byBook[f.book] ||= {})[`${f.ch}:${f.v}`] ||= []).push([value, votes])
  kept++
}

mkdirSync('public/crossrefs', { recursive: true })
for (const [book, verses] of Object.entries(byBook)) {
  const out = {}
  for (const [k, list] of Object.entries(verses)) {
    out[k] = list.sort((x, y) => y[1] - x[1]).slice(0, MAX_PER_VERSE).map(x => x[0])
  }
  writeFileSync(`public/crossrefs/${book}.json`, JSON.stringify(out))
}
writeFileSync('public/crossrefs/LICENSE.txt',
  'Cross-reference data: OpenBible.info (https://www.openbible.info/labs/cross-references/), licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).\n')
console.log(`${kept} Verweise, ${Object.keys(byBook).length} Bücher`)
