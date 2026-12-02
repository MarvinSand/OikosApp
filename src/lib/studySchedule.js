// Wöchentlicher Termin einer Bible Study: Wochentag (0=So … 6=Sa) + "HH:MM"
// in der Zeitzone des Erstellers → nächster Zeitpunkt als Date.

function tzOffset(ts, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(ts)).map(x => [x.type, x.value]))
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second)
  return asUtc - Math.floor(ts / 1000) * 1000
}

function localParts(ts, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(ts)).map(x => [x.type, x.value]))
  return { y: +p.year, m: +p.month, d: +p.day }
}

// Läuft ein Termin gerade (bis 2 h nach Beginn), zählt er noch als „nächster“.
export function nextStudyDate({ schedule_weekday: wd, schedule_time: time, schedule_tz: tz }, from = new Date()) {
  if (wd == null || !time) return null
  const zone = tz || 'Europe/Berlin'
  const [h, min] = time.split(':').map(Number)
  const limit = from.getTime() - 2 * 3600 * 1000
  for (let i = 0; i <= 8; i++) {
    const { y, m, d } = localParts(from.getTime() + i * 86400000, zone)
    if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== wd) continue
    const guess = Date.UTC(y, m - 1, d, h, min)
    let at = guess - tzOffset(guess, zone)
    at = guess - tzOffset(at, zone)
    if (at >= limit) return new Date(at)
  }
  return null
}

export function isStudyLive(room, now = new Date()) {
  const next = nextStudyDate(room, now)
  if (!next) return false
  const diff = next.getTime() - now.getTime()
  return diff <= 15 * 60 * 1000 && diff >= -2 * 3600 * 1000
}

export function formatStudyDate(date, lang = 'de') {
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'de-DE', {
    weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  }).format(date)
}

export const WEEKDAYS_DE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']
