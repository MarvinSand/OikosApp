// Querverweise (OpenBible.info, CC BY 4.0). Statische Daten je Quellbuch unter
// /crossrefs/<BUCH>.json (erzeugt per scripts/build-crossrefs.mjs), unabhängig von der Übersetzung.
import { bookName } from './bibleBooks'
import { getLang } from '../i18n'

const cache = new Map() // BOOK -> Promise<object|null>

export function loadBookCrossRefs(book) {
  if (!cache.has(book)) {
    const url = `${import.meta.env.BASE_URL || '/'}crossrefs/${book}.json`
    cache.set(book, fetch(url).then(r => (r.ok ? r.json() : null)).catch(() => null).then(d => {
      if (!d) cache.delete(book)
      return d
    }))
  }
  return cache.get(book)
}

// "JHN.3.16" | "PRO.8.22-30" → { book, chapter, verseStart, verseEnd, ref, label }
export function parseCrossRef(s) {
  const m = String(s).match(/^([1-3A-Z]{3})\.(\d+)\.(\d+)(?:-(\d+))?$/)
  if (!m) return null
  const book = m[1], chapter = +m[2], verseStart = +m[3], verseEnd = m[4] ? +m[4] : null
  const sep = getLang() === 'en' ? ':' : ','
  const label = `${bookName(book)} ${chapter}${sep}${verseStart}${verseEnd ? `-${verseEnd}` : ''}`
  const ref = verseEnd ? `${book}.${chapter}.${verseStart}-${book}.${chapter}.${verseEnd}` : `${book}.${chapter}.${verseStart}`
  return { book, chapter, verseStart, verseEnd, ref, label }
}

// Verweise für markierte Verse (Reihum gemischt, damit jeder Vers vorkommt; Duplikate raus).
export async function crossRefsFor(book, chapter, verseStart, verseEnd, limit = 30) {
  const data = await loadBookCrossRefs(book)
  if (!data) return null
  const lists = []
  for (let v = verseStart; v <= (verseEnd ?? verseStart); v++) lists.push(data[`${chapter}:${v}`] || [])
  const seen = new Set(), out = []
  for (let i = 0; out.length < limit && lists.some(l => i < l.length); i++) {
    for (const l of lists) {
      const s = l[i]
      if (s && !seen.has(s)) { seen.add(s); const p = parseCrossRef(s); if (p) out.push(p) }
    }
  }
  return out
}
