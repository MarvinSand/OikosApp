import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import {
  ArrowRight, BellRing, Share2, BookOpen, CalendarDays, Check, ChevronDown, Globe,
  HandHeart, HeartHandshake, Home, Layers, LogIn, MapPin, MessageCircle, Monitor, Network, Newspaper, NotebookPen, Route,
  ScrollText, ShieldCheck, Smartphone, Sparkles, Users, Video,
} from 'lucide-react'
import { PLAY_STORE_URL, APP_STORE_URL } from '../lib/stores'
import { appUrl, isLandingOnlyHost } from '../lib/platform'
import { isLite } from '../lib/perf'
import Phone3D from '../components/landing/Phone3D'
import Tilt from '../components/landing/Tilt'
import './landing.css'

// Öffentliche Startseite der Domain (nur Web, ausgeloggt). Erzählt die Vision
// von Oikos Connect als cineastische Geschichte: vom eigenen Umfeld über das
// gezielte Gebet bis zur weltweiten Familie. Bilder/Videos: mit Higgsfield
// generiert (public/landing/img, /video), App-Screens: echte Screenshots
// (public/landing/app). Keine Datenabfragen.

// Auf der reinen Landing-Domain (oikosconnect.net) liegt die App auf app.oikosconnect.net:
// Links zu Login/Registrierung werden dort zu echten Links auf die Subdomain.
//
// „Anmelden“ (genau `/auth`, ohne Registrierung) fragt zuerst, ob man lieber die
// iOS-App aus dem App Store nutzen will (LoginPrompt); wer „Web-App“ wählt,
// wird 30 Tage lang nicht mehr gefragt. Auf Android erscheint die Frage nicht
// (der App Store ist dort nutzlos), ebenso ohne App-Store-Link.
const LoginPromptCtx = createContext(null)
const SKIP_KEY = 'oikos-landing-web-login'
const SKIP_MS = 30 * 24 * 3600 * 1000
const isAndroid = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)
function skipPrompt() {
  try { return Date.now() - Number(localStorage.getItem(SKIP_KEY) || 0) < SKIP_MS } catch { return false }
}
function rememberWebChoice() {
  try { localStorage.setItem(SKIP_KEY, String(Date.now())) } catch { /* ignore */ }
}

function Link({ to, ...props }) {
  const ask = useContext(LoginPromptCtx)
  const isLogin = to === '/auth'
  const href = typeof to === 'string' && to.startsWith('/auth') ? appUrl(to) : to
  const onClick = (e) => {
    props.onClick?.(e)
    if (!isLogin || !ask || !APP_STORE_URL || isAndroid() || skipPrompt()) return
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    ask(href)
  }
  if (typeof to === 'string' && to.startsWith('/auth') && href !== to) return <a {...props} href={href} onClick={onClick} />
  return <RouterLink {...props} to={to === '/welcome' && isLandingOnlyHost ? '/' : to} onClick={onClick} />
}

// Hinweis-Dialog vor dem Login: App Store oder Web-App
function LoginPrompt({ href, onClose }) {
  const navigate = useNavigate()
  const primaryRef = useRef(null)

  useEffect(() => {
    const prev = document.activeElement
    primaryRef.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab') {
        const f = [...document.querySelectorAll('.lp-dialog a, .lp-dialog button')]
        if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.() }
  }, [onClose])

  const goWeb = () => {
    rememberWebChoice()
    onClose()
    if (/^https?:/.test(href)) window.location.assign(href)
    else navigate(href)
  }

  return (
    <div className="lp-dialog-backdrop" onClick={onClose}>
      <div className="lp-dialog" role="dialog" aria-modal="true" aria-labelledby="lp-dialog-title" onClick={(e) => e.stopPropagation()}>
        <img src="/landing/icon.webp" alt="" width="56" height="56" className="lp-dialog-icon" />
        <h2 id="lp-dialog-title">Oikos Connect gibt es jetzt im App Store</h2>
        <p>Die App ist da: schneller, mit Benachrichtigungen und Gebets-Erinnerungen. Möchtest du sie nutzen oder in der Web-App weitermachen?</p>
        <div className="lp-dialog-actions">
          <a ref={primaryRef} href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="lp-btn lp-btn-primary" onClick={onClose}>
            Im App Store laden<span className="sr-only"> (öffnet in neuem Tab)</span>
          </a>
          <button type="button" className="lp-btn lp-btn-glass" onClick={goWeb}>In der Web-App weitermachen</button>
        </div>
        <button type="button" className="lp-dialog-close" onClick={onClose}>Schließen</button>
      </div>
    </div>
  )
}

// Schwere Teile (Weltkugel mit Länderdaten, Gebets-Animation) als eigene Chunks
const NetworkGlobe = lazy(() => import('../components/landing/NetworkGlobe'))
const PrayerField = lazy(() => import('../components/landing/PrayerField'))

const IMG = '/landing/img/'
const APP = '/landing/app/'
const VID = '/landing/video/'


// Schwebende Karten um das Hero-Handy: passend zur gerade gezeigten App-Ansicht
// (gleiche Reihenfolge wie FEATURES). Je 3 Pin-Karten + 1 Avatar-Karte.
const HERO_CARDS = [
  { pins: [['📖', 'Psalm 23', 'Live geteilt'], ['🎥', 'Video-Raum', '6 Teilnehmer'], ['🔴', 'Live', 'Hauskreis Frankfurt']], avs: [['M', '#FFD2B8'], ['D', '#BDF0DC'], ['S', '#D9C8FF']], avTitle: 'Marie leitet', avSub: 'alle lesen mit' },
  { pins: [['🔗', 'Querverweise', '12 Stellen'], ['📝', 'Öffentliche Notizen', '3 Gedanken'], ['🎨', 'Markieren', 'In 5 Farben']], avs: [['E', '#BDF0DC'], ['D', '#FFD2B8'], ['R', '#D9C8FF']], avTitle: 'Johannes 3,16', avSub: 'im Kontext' },
  { pins: [['📅', 'Jeden Donnerstag', '20:00 Uhr'], ['🔁', 'Wiederholung', 'Wöchentlich'], ['🌍', 'Offen', 'Für alle Geschwister']], avs: [['K', '#FFE08A'], ['J', '#BDF0DC'], ['T', '#D9C8FF']], avTitle: 'Bibelstudium', avSub: 'nächster Termin' },
  { pins: [['👥', 'Gruppenräume', 'Zufällig geteilt'], ['🎙️', 'Sprechen', 'In kleinen Gruppen'], ['↩️', 'Zurück', 'Alle im Hauptraum']], avs: [['A', '#FFD2B8'], ['B', '#BDF0DC'], ['C', '#D9C8FF']], avTitle: '3 Gruppen', avSub: 'im Austausch' },
  { pins: [['📍', 'Weltkarte', 'In deiner Nähe'], ['🏠', 'Gemeinden', 'Mehrere Standorte'], ['🙋', 'Geschwister', 'Sichtbar nach Wahl']], avs: [['B', '#FFD2B8'], ['A', '#BDF0DC'], ['K', '#D9C8FF']], avTitle: 'Geschwister', avSub: 'in deiner Nähe' },
  { pins: [['🎵', 'Lobpreisabend', 'Heute · 19:30'], ['🤝', 'Evangelisation', 'Samstag'], ['📅', 'Einzeltermine', 'Mehrere Daten']], avs: [['B', '#FFD2B8'], ['A', '#BDF0DC'], ['K', '#D9C8FF']], avTitle: 'Event-Chat', avSub: 'mit allen Teilnehmern' },
  { pins: [['🤝', 'Geschwister', 'Gemeinsame Freunde'], ['🔎', 'Suchen', 'Nach Namen'], ['✨', 'Neu dabei', 'Willkommen heißen']], avs: [['L', '#FFD2B8'], ['B', '#BDF0DC'], ['M', '#D9C8FF']], avTitle: '4 gemeinsame', avSub: 'Geschwister' },
  { pins: [['🧑‍🤝‍🧑', 'Dein Umfeld', '12 Menschen im Blick'], ['🔗', 'Verbindungen', 'Familie · Freunde'], ['🙏', 'Gebetsmodus', 'Für alle beten']], avs: [['L', '#FFD2B8'], ['B', '#BDF0DC'], ['M', '#D9C8FF']], avTitle: 'Lisa, Ben, Mama', avSub: 'heute im Gebet' },
  { pins: [['🙏', 'Gebetsmodus', 'Person für Person'], ['✅', 'Gebet erhört', 'Für Lisa'], ['📋', 'Gebetslisten', 'Familie · Freunde']], avs: [['A', '#BDF0DC'], ['K', '#D9C8FF'], ['S', '#FFE08A']], avTitle: '9 Personen', avSub: 'beten mit dir' },
  { pins: [['🛤️', 'Story-Line', 'Jeder Schritt zählt'], ['📈', 'Impact', 'Stufe 3 erreicht'], ['💬', 'Anliegen', 'Neu für Ben']], avs: [['B', '#FFD2B8'], ['L', '#BDF0DC'], ['T', '#D9C8FF']], avTitle: 'Ben', avSub: 'wird begleitet' },
  { pins: [['📰', 'Zeugnis', 'Gott hat gehandelt'], ['📖', 'Bibelstelle', 'Direkt im Text'], ['📤', 'Teilen', 'Im Feed oder Chat']], avs: [['M', '#FFD2B8'], ['P', '#BDF0DC'], ['C', '#D9C8FF']], avTitle: 'Neuer Beitrag', avSub: 'von Geschwistern' },
  { pins: [['📜', 'Bekenntnis', 'Heute aussprechen'], ['📖', 'Bibelstelle', 'Römer 8,31'], ['🔁', 'Täglich', '7 Tage am Stück']], avs: [['H', '#FFE08A'], ['A', '#BDF0DC'], ['G', '#D9C8FF']], avTitle: 'Gottes Wahrheit', avSub: 'laut ausgesprochen' },
  { pins: [['💬', 'Direktnachricht', 'Neu von Lisa'], ['👥', 'Gruppenchat', 'Hauskreis'], ['🙏', 'Gebetsanliegen', 'Im Chat geteilt']], avs: [['L', '#FFD2B8'], ['F', '#BDF0DC'], ['W', '#D9C8FF']], avTitle: '3 neue', avSub: 'Nachrichten' },
  { pins: [['⭐', 'Aktuelles', 'Wichtige Infos'], ['📍', 'Events', 'Heute in deiner Nähe'], ['🙏', 'Gebet des Tages', 'Mitbeten']], avs: [['M', '#FFD2B8'], ['N', '#BDF0DC'], ['O', '#D9C8FF']], avTitle: 'Willkommen', avSub: 'zurück' },
]
const HERO_SLOTS = ['lp-fc-a', 'lp-fc-b', 'lp-fc-c']
const HERO_DEPTH = [90, 70, 120]
const heroCards = (i) => {
  const c = HERO_CARDS[i]
  const out = c.pins.map(([emoji, title, sub], k) => ({
    id: `${i}-${k}`, className: HERO_SLOTS[k], depth: HERO_DEPTH[k], decorative: true, index: k,
    children: (<div className="lp-chipcard"><Pin emoji={emoji} pulse={k === 0} /><span><b>{title}</b><i>{sub}</i></span></div>),
  }))
  out.push({
    id: `${i}-d`, className: 'lp-fc-d', depth: 55, decorative: true, index: 3,
    children: (
      <div className="lp-chipcard lp-chipcard-avatars">
        <span className="lp-avs">{c.avs.map(([l, bg]) => <u key={l} style={{ background: bg }}>{l}</u>)}</span>
        <span><b>{c.avTitle}</b><i>{c.avSub}</i></span>
      </div>
    ),
  })
  return out
}

const MARQUEE = [
  ['📖', 'Bibel & Querverweise'], ['🎥', 'Bibelstudium live'], ['📍', 'Die Weltkarte'], ['🏠', 'Hausgemeinde'],
  ['🤝', 'Outreach & Evangelisation'], ['🎵', 'Lobpreis'], ['🙏', 'Gebetskreise'],
]

const TOPICS = [
  { img: 'weltkarte', emoji: '📍', title: 'Die Weltkarte', text: 'Geschwister, Gemeinden und Events in deiner Nähe.', alt: 'Eine Hand hält ein Smartphone mit der Weltkarte der App, goldene Lichtlinien führen über eine Stadt bei Nacht' },
  { img: 'bibel', emoji: '📖', title: 'Bibelstudium', kind: 'event', text: 'Gemeinsam lesen, Verse teilen.', alt: 'Fünf Freunde im Bibelkreis, eine Person zeigt die Bibel-Ansicht der App auf dem Smartphone' },
  { img: 'haus', emoji: '🏠', title: 'Hausgemeinde', kind: 'gemeinde', text: 'Hauskreise gründen und finden.', alt: 'Hausgemeinde im Wohnzimmer, ein Mann zeigt die Community-Liste der App' },
  { img: 'outreach', emoji: '🤝', title: 'Outreach & Evangelisation', kind: 'event', text: 'Einsätze planen, Glauben teilen.', alt: 'Freiwillige sprechen in einer Fußgängerzone mit Passanten, eine Person zeigt die Karten-Ansicht der App' },
  { img: 'lobpreis', emoji: '🎵', title: 'Lobpreis & Events', kind: 'event', text: 'Events erstellen, andere einladen.', alt: 'Lobpreisabend im Freien unter Lichterketten, eine Person hält die App hoch' },
  { img: 'gebet', emoji: '🙏', title: 'Gebet & Gebetskreise', kind: 'sibling', text: 'Anliegen teilen, gemeinsam beten.', alt: 'Eine Frau betet im Morgenlicht mit dem Smartphone an der Brust' },
]

const PILLARS = [
  { icon: Network, title: 'Merken', text: 'Alle Menschen aus deinem Umfeld, mit Namen und Anliegen.' },
  { icon: HandHeart, title: 'Gezielt beten', text: 'Person für Person, mit konkretem Anliegen.' },
  { icon: Sparkles, title: 'Bewegen', text: 'Wer für Menschen einsteht, bewegt etwas.' },
]

const FEATURES = [
  { icon: Video, title: 'Bibelstudium live', screen: 'n-01-bibelstudium-live' },
  { icon: BookOpen, title: 'Bibel & Querverweise', screen: 'n-06-bibel-querverweise' },
  { icon: CalendarDays, title: 'Studium-Termine', screen: 'n-11-bibelstudium-termine' },
  { icon: Share2, title: 'Teilen per Link', text: 'Bibelstudium in Gruppen außerhalb der App einladen.' },
  { icon: BellRing, title: 'Ich bin dabei', text: 'Zusagen, Teilnehmerzahl sehen, kurz vorher erinnert werden.' },
  { icon: Layers, title: 'Gruppenräume', screen: 'n-02-gruppenraeume' },
  { icon: Globe, title: 'Weltkarte', screen: 'n-03-weltkarte' },
  { icon: MapPin, title: 'Events', screen: 'n-04-event-evangelisation' },
  { icon: Users, title: 'Geschwister', screen: 'n-05-geschwister' },
  { icon: Network, title: 'Oikos Map', screen: 'n-07-oikos-map' },
  { icon: HandHeart, title: 'Gebete', screen: 'n-08-gebete' },
  { icon: Route, title: 'Menschen begleiten', screen: 'n-12-menschen-begleiten' },
  { icon: Newspaper, title: 'Feed', screen: 'n-09-feed' },
  { icon: ScrollText, title: 'Bekenntnisse', screen: 'n-10-bekenntnisse' },
  { icon: MessageCircle, title: 'Chats', screen: 'n-13-chats' },
  { icon: Home, title: 'Startseite', screen: 'n-14-startseite' },
]

// Bibel & Studium: eigener, prominenter Bereich
const BIBLE_POINTS = [
  { icon: Video, title: 'Live im Video-Raum', text: 'Alle lesen dieselbe Stelle, die Leitung führt.' },
  { icon: BookOpen, title: 'Querverweise', text: 'Bis zu 25 verwandte Stellen pro Vers.' },
  { icon: NotebookPen, title: 'Öffentliche Notizen', text: 'Gedanken anderer direkt beim Vers.' },
  { icon: CalendarDays, title: 'Feste Termine', text: 'Einmalig, wöchentlich oder einzeln geplant.' },
  { icon: Layers, title: 'Gruppenräume', text: 'In kleinen Gruppen austauschen, dann zurück.' },
  { icon: Users, title: 'Offen oder in der Community', text: 'Du bestimmst, wer teilnehmen darf.' },
]
const MORE = [
  [LogIn, 'Anmelden mit YouVersion'], [Video, 'Sprach- & Videoräume'], [Globe, 'Weltkarte mit Events'],
  [Users, 'Geschwister finden'], [HandHeart, 'Gebete & Gebetsmodus'], [Newspaper, 'Feed mit Bibelstellen'],
  [ScrollText, 'Bekenntnisse'], [MessageCircle, 'Chats & Gruppen'], [Route, 'Menschen begleiten'], [Network, 'Oikos Map'],
]

const FEATURE_SCREENS = FEATURES.map(f => ({ src: `${APP}${f.screen}.webp`, alt: `App-Ansicht: ${f.title}` }))

const VALUES = [
  { icon: ShieldCheck, title: 'Du entscheidest', text: 'Du bestimmst, wer was sieht.' },
  { icon: HeartHandshake, title: 'Geschützter Raum', text: 'Melden und Blockieren überall.' },
  { icon: Sparkles, title: 'Kostenlos & werbefrei', text: 'Keine Werbung, keine Datenweitergabe.' },
]

const LAYERS = [
  { key: 'sibling', icon: Users, label: 'Geschwister' },
  { key: 'event', icon: CalendarDays, label: 'Events' },
  { key: 'gemeinde', icon: Home, label: 'Gemeinden' },
]


const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function Reveal({ children, className = '', delay = 0, as: Tag = 'div' }) {
  const ref = useRef(null)
  const [shown, setShown] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    if (shown || !ref.current) return
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setShown(true); io.disconnect() }
    }, { threshold: 0.15 })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [shown])

  return (
    <Tag
      ref={ref}
      className={`lp-reveal ${shown ? 'is-in' : ''} ${className}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  )
}

// Hintergrund-Video: nur auf breiten Bildschirmen, ohne Bewegungsreduktion und
// Datensparmodus; spielt nur, solange es sichtbar ist. Darunter liegt das Standbild.
function BgVideo({ name, className = '', when = 'wide' }) {
  const ref = useRef(null)
  const [ok, setOk] = useState(false)
  const [near, setNear] = useState(false)
  const [vis, setVis] = useState(false)

  useEffect(() => {
    const wide = window.matchMedia?.('(min-width: 768px)').matches
    if (!isLite && (when === 'wide' ? wide : !wide) && !reduceMotion() && !navigator.connection?.saveData) setOk(true)
  }, [])
  // Datei erst anfordern, wenn der Abschnitt fast sichtbar ist (spart auf dem
  // Handy ~300 kB beim Start); danach nur abspielen, solange sichtbar.
  useEffect(() => {
    const v = ref.current
    if (!ok || !v) return
    const io = new IntersectionObserver(([e]) => {
      setVis(e.isIntersecting)
      if (e.isIntersecting) setNear(true)
    }, { threshold: 0.01, rootMargin: '300px' })
    io.observe(v)
    return () => io.disconnect()
  }, [ok])
  // play() erst, wenn `src` im DOM steht (nach dem Re-Render durch setNear)
  useEffect(() => {
    const v = ref.current
    if (!v || !near) return
    if (vis) v.play().catch(() => {}); else v.pause()
  }, [vis, near])

  if (!ok) return null
  return (
    <video
      ref={ref}
      className={`lp-bgvideo ${className}`}
      src={near ? `${VID}${name}.mp4` : undefined}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
      onError={() => setOk(false)}
    />
  )
}

// Rendert die (schweren) Kinder erst, wenn der Platzhalter in die Nähe des
// Bildschirms kommt – Globus/Gebets-Animation laden so weder Code noch
// Geodaten, bevor man dort ankommt.
function NearView({ children, className = '', rootMargin = '600px' }) {
  const ref = useRef(null)
  const [on, setOn] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (on || !ref.current) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect() } }, { rootMargin })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [on, rootMargin])
  return on ? children : <div ref={ref} className={className} />
}

function Photo({ name, alt, ratio = 'p', sizes = '(min-width: 900px) 360px, 80vw', eager = false }) {
  return (
    <img
      src={`${IMG}${name}-1000.webp`}
      srcSet={`${IMG}${name}-600.webp 600w, ${IMG}${name}-1000.webp 1000w`}
      sizes={sizes}
      width={ratio === 'p' ? 1000 : 1600}
      height={ratio === 'p' ? 1250 : 900}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  )
}

// Event-Pin im Look der App (babyblaues Quadrat, weißer Rand, Radar-Ringe)
function Pin({ emoji, pulse = false }) {
  return (
    <span className={`lp-pin ${pulse ? 'is-pulse' : ''}`} aria-hidden="true">
      <span>{emoji}</span>
    </span>
  )
}

export default function Landing() {
  const rootRef = useRef(null)
  const tabsRef = useRef(null)
  const resumeRef = useRef(0)
  const [scrolled, setScrolled] = useState(false)
  const [loginHref, setLoginHref] = useState(null)
  const closeLogin = useCallback(() => setLoginHref(null), [])
  const [kinds, setKinds] = useState({ sibling: true, event: true, gemeinde: true })
  const [focusKind, setFocusKind] = useState(null)
  const [feature, setFeature] = useState(0)
  const [autoplay, setAutoplay] = useState(true)

  useEffect(() => {
    const prevTitle = document.title
    document.title = 'Oikos Connect – Verbunden im Glauben, rund um die Welt'
    return () => { document.title = prevTitle }
  }, [])

  // Scroll: Header-Glas, Fortschrittsbalken, Parallax-Variable
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    let raf = 0
    const still = reduceMotion()
    const update = () => {
      raf = 0
      const st = root.scrollTop
      const max = Math.max(1, root.scrollHeight - root.clientHeight)
      setScrolled(prev => (prev !== st > 24 ? st > 24 : prev))
      root.style.setProperty('--prog', (st / max).toFixed(4))
      if (!still) root.style.setProperty('--sy', String(Math.round(st)))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    root.addEventListener('scroll', onScroll, { passive: true })
    update()
    return () => { root.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf) }
  }, [])

  // Handy blättert von selbst durch die App-Ansichten; wählt jemand selbst, pausiert
  // das, und nach 12 s ohne weitere Eingabe geht es automatisch weiter.
  useEffect(() => {
    if (!autoplay || reduceMotion()) return
    const t = setInterval(() => setFeature(f => (f + 1) % FEATURES.length), 3600)
    return () => clearInterval(t)
  }, [autoplay])
  useEffect(() => () => clearTimeout(resumeRef.current), [])

  // aktiven Tab in der (mobil wischbaren) Leiste mittig halten
  useEffect(() => {
    const box = tabsRef.current
    const el = box?.children[feature]
    if (!box || !el || box.scrollWidth <= box.clientWidth) return
    box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.clientWidth) / 2, behavior: reduceMotion() ? 'auto' : 'smooth' })
  }, [feature])

  const scrollToId = useCallback((id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' })
  }, [])
  const pickFeature = (i) => {
    setAutoplay(false); setFeature(i)
    clearTimeout(resumeRef.current)
    resumeRef.current = setTimeout(() => setAutoplay(true), 12000)
  }

  // Magnetische Buttons (nur mit Maus)
  const magnet = (e) => {
    if (e.pointerType === 'touch' || reduceMotion()) return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${((e.clientX - r.left) / r.width - 0.5) * 10}px`)
    el.style.setProperty('--my', `${((e.clientY - r.top) / r.height - 0.5) * 8}px`)
  }
  const unmagnet = (e) => { e.currentTarget.style.setProperty('--mx', '0px'); e.currentTarget.style.setProperty('--my', '0px') }

  return (
    <LoginPromptCtx.Provider value={setLoginHref}>
    <div ref={rootRef} className={`lp h-full w-full overflow-y-auto overflow-x-hidden ${isLite ? 'lp-lite' : ''}`}>
      <div className="lp-progress" aria-hidden="true" />
      <div className="lp-grain" aria-hidden="true" />
      <a href="#main" className="lp-skip" onClick={(e) => { e.preventDefault(); scrollToId('main') }}>
        Zum Inhalt springen
      </a>

      {/* ── Header ─────────────────────────────────────────── */}
      <header className={`lp-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="lp-wrap h-full flex items-center justify-between gap-4">
          <Link to="/welcome" className="lp-brand no-anim" aria-label="Oikos Connect – Startseite">
            <img src="/landing/icon.webp" alt="" width="38" height="38" />
            <span>Oikos Connect</span>
          </Link>
          <nav aria-label="Hauptnavigation" className="hidden lg:flex items-center gap-1">
            {[['bibel', 'Bibel & Studium'], ['oikos', 'Was ist Oikos?'], ['themen', 'Themen'], ['weltweit', 'Weltweit'], ['download', 'Download']].map(([id, label]) => (
              <button key={id} type="button" className="lp-navlink" onClick={() => scrollToId(id)}>{label}</button>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/auth" className="lp-btn lp-btn-glass lp-btn-sm">Anmelden</Link>
            <Link to="/auth?mode=register" className="lp-btn lp-btn-primary lp-btn-sm lp-only-sm-up">Kostenlos starten</Link>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="outline-none">
        {/* ── Hero: Sonnenaufgang + 3D-Handy ─────────────────── */}
        <section className="lp-hero" aria-labelledby="hero-title">
          <picture className="lp-hero-media">
            <source media="(max-aspect-ratio: 4/5)" srcSet={`${IMG}hero-tall-1080.webp`} />
            <img
              src={`${IMG}hero-2400.webp`}
              srcSet={`${IMG}hero-1400.webp 1400w, ${IMG}hero-2400.webp 2400w`}
              sizes="100vw"
              alt=""
              fetchPriority="high"
              decoding="async"
            />
          </picture>
          <div className="lp-aurora" aria-hidden="true"><i /><i /><i /></div>
          <div className="lp-wrap lp-hero-grid">
            <div className="lp-hero-copy">
              <p className="lp-eyebrow lp-rise">One Family · One Mission · One Oikos</p>
              <h1 id="hero-title" className="lp-display mt-6 lp-rise" style={{ animationDelay: '120ms' }}>
                Glaube, der <span className="lp-gold">verbindet.</span>
              </h1>
              <p className="lp-lead lp-rise" style={{ animationDelay: '260ms' }}>
                Lies die Bibel gemeinsam. Bete gezielt für deine Menschen. Finde Geschwister in deiner Nähe.
              </p>
              <div className="lp-cta lp-rise" style={{ animationDelay: '400ms' }}>
                <Link to="/auth?mode=register" className="lp-btn lp-btn-primary lp-magnet" onPointerMove={magnet} onPointerLeave={unmagnet}>
                  Kostenlos starten <ArrowRight size={18} className="lp-arrow" aria-hidden="true" />
                </Link>
                <button type="button" className="lp-btn lp-btn-glass" onClick={() => scrollToId('oikos')}>
                  Oikos Map ansehen
                </button>
              </div>
              <ul className="lp-avail lp-rise" style={{ animationDelay: '520ms' }} aria-label="Verfügbar auf">
                <li><Monitor size={16} aria-hidden="true" /> Web-App</li>
                <li><Smartphone size={16} aria-hidden="true" /> iPhone</li>
                <li><Smartphone size={16} aria-hidden="true" /> Android</li>
                <li><Check size={16} aria-hidden="true" /> Kostenlos &amp; werbefrei</li>
              </ul>
            </div>

            <div className="lp-hero-phone lp-rise" style={{ animationDelay: '300ms' }}>
              <div id="app-screen" role="tabpanel" aria-labelledby={`tab-${feature}`}>
                <Phone3D
                  screens={FEATURE_SCREENS}
                  active={feature}
                  cards={heroCards(feature)}
                />
              </div>
              <div ref={tabsRef} className="lp-tabs lp-herotabs" role="tablist" aria-label="App-Ansichten">
                {FEATURES.map((f, i) => {
                  const Icon = f.icon
                  return (
                    <button
                      key={f.title}
                      type="button"
                      role="tab"
                      id={`tab-${i}`}
                      aria-selected={feature === i}
                      aria-controls="app-screen"
                      className={`lp-tab ${feature === i ? 'is-active' : ''}`}
                      onClick={() => pickFeature(i)}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span className="lp-tab-title">{f.title}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
          <button type="button" className="lp-scroll" onClick={() => scrollToId('oikos')} aria-label="Weiter nach unten">
            <ChevronDown size={20} aria-hidden="true" />
          </button>
        </section>

        {/* ── Themen-Band ────────────────────────────────────── */}
        <div id="themen-band" className="lp-marquee" aria-label="Themen von Oikos Connect">
          <div className="lp-marquee-track">
            {[0, 1].map(k => (
              <div key={k} className="lp-marquee-row" aria-hidden={k === 1}>
                {MARQUEE.map(([e, t]) => (
                  <span key={t} className="lp-mq-item"><Pin emoji={e} />{t}</span>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* ── Bibel & Studium (Highlight) ───────────────────── */}
        <section id="bibel" className="lp-section lp-bible scroll-mt-16" aria-labelledby="bibel-title">
          <div className="lp-bible-glow" aria-hidden="true" />
          <div className="lp-wrap relative">
            <Reveal className="lp-bible-head">
              <p className="lp-eyebrow center">Neu · Bibel &amp; Studium</p>
              <h2 id="bibel-title" className="lp-h2 mt-5">
                Gemeinsam in <span className="lp-gold">Gottes Wort.</span>
              </h2>
              <p className="lp-lead mt-4">Bibelstudium live per Video. Jeden Vers im Kontext verstehen.</p>
            </Reveal>

            <div className="lp-bible-stage">
              <Reveal className="lp-bs-phone is-side" delay={80}>
                <img src={`${APP}n-06-bibel-querverweise.webp`} width="720" height="1668" loading="lazy" decoding="async" alt="App-Ansicht: Johannes 3,16 mit zwölf Querverweisen und öffentlichen Notizen" />
                <span className="lp-bs-tag">Querverweise &amp; Notizen</span>
              </Reveal>
              <Reveal className="lp-bs-phone is-main">
                <img src={`${APP}n-01-bibelstudium-live.webp`} width="720" height="1668" loading="lazy" decoding="async" alt="App-Ansicht: Video-Raum Psalm-Studium, darunter Psalm 23 live geteilt" />
                <span className="lp-bs-tag is-live"><i aria-hidden="true" /> Live-Studium</span>
              </Reveal>
              <Reveal className="lp-bs-phone is-side" delay={160}>
                <img src={`${APP}n-11-bibelstudium-termine.webp`} width="720" height="1668" loading="lazy" decoding="async" alt="App-Ansicht: Bibelstudium-Termine mit wöchentlicher Wiederholung" />
                <span className="lp-bs-tag">Feste Termine</span>
              </Reveal>
            </div>

            <ul className="lp-bible-points">
              {BIBLE_POINTS.map(({ icon: Icon, title, text }, i) => (
                <Reveal as="li" key={title} delay={i * 70} className="lp-bp">
                  <span className="lp-card-icon"><Icon size={22} aria-hidden="true" /></span>
                  <div><h3>{title}</h3><p>{text}</p></div>
                </Reveal>
              ))}
            </ul>

            <div className="lp-bible-cta">
              <Link to="/auth?mode=register" className="lp-btn lp-btn-primary lp-magnet" onPointerMove={magnet} onPointerLeave={unmagnet}>
                Bibelstudium starten <ArrowRight size={18} className="lp-arrow" aria-hidden="true" />
              </Link>
              <p className="lp-bible-note">Querverweise: OpenBible.info (CC BY 4.0)</p>
            </div>
          </div>
        </section>

        {/* ── Was ist Oikos? + Gebet vermehrt sich (direkt unter „Unsere Hoffnung“) ── */}
        <section id="oikos" className="lp-section lp-prayer scroll-mt-16" aria-labelledby="oikos-title" style={{ paddingTop: 24 }}>
          <picture className="lp-prayer-media" aria-hidden="true">
            <img src={`${IMG}beams-1400.webp`} srcSet={`${IMG}beams-1400.webp 1400w, ${IMG}beams-2400.webp 2400w`} sizes="100vw" alt="" loading="lazy" decoding="async" />
          </picture>
          <BgVideo name="beams" className="lp-prayer-video" />
          <div className="lp-bigword" aria-hidden="true" style={{ transform: 'translate3d(calc(var(--sy, 0) * -0.12px), 0, 0)' }}>OIKOS · οἶκος · OIKOS</div>
          <div className="lp-wrap relative">
            <Reveal className="lp-prayer-head">
              <p className="lp-eyebrow center">Dein Oikos</p>
              <h2 id="oikos-title" className="lp-h2 mt-5">
                Ein Gebet. <span className="lp-gold">Eine Bewegung.</span>
              </h2>
              <p className="lp-lead mt-4">Tippe auf eine Person und sieh, was geschieht.</p>
            </Reveal>

            <Reveal delay={100} className="lp-stage-wrap">
              <NearView className="lp-prayer-stage">
              <Suspense fallback={<div className="lp-prayer-stage" />}>
                <PrayerField
                  className="lp-prayer-field"
                  backdrop={(
                    <div className="lp-stage-backdrop" aria-hidden="true">
                      <img src={`${IMG}beams-tall-1000.webp`} alt="" width="1000" height="1333" loading="lazy" decoding="async" />
                      <BgVideo name="beams-tall" when="narrow" className="lp-stage-video" />
                    </div>
                  )}
                />
              </Suspense>
              </NearView>
            </Reveal>

            <div className="lp-oikos-grid">
              <ol className="lp-pillars">
                {PILLARS.map(({ icon: Icon, title, text }, i) => (
                  <Reveal as="li" key={title} delay={i * 110} className="lp-pillar">
                    <span className="lp-pillar-num" aria-hidden="true">0{i + 1}</span>
                    <span className="lp-card-icon"><Icon size={22} aria-hidden="true" /></span>
                    <div>
                      <h3>{title}</h3>
                      <p>{text}</p>
                    </div>
                  </Reveal>
                ))}
              </ol>
            </div>

            <Reveal delay={60}>
              <div className="lp-verses is-single">
                <figure className="lp-verse">
                  <blockquote>„Des Gerechten Gebet vermag viel, wenn es ernstlich ist.“</blockquote>
                  <figcaption>Jakobus 5,16 (Lutherbibel)</figcaption>
                </figure>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ── Weltweit ─────────────────────────────────────── */}
        <section id="weltweit" className="lp-world-sec scroll-mt-16" aria-labelledby="discover-title">
          <div id="themen" className="lp-section lp-discover scroll-mt-16" aria-labelledby="discover-title">
            <div className="lp-wrap">
              <Reveal className="max-w-3xl">
                <p className="lp-eyebrow">Weltweit verbunden</p>
                <h2 id="discover-title" className="lp-h2 mt-5">
                  Eine Familie über alle Grenzen. <span className="lp-gold">Entdecke, wer in deiner Nähe glaubt.</span>
                </h2>
              </Reveal>

              <div className="lp-discover-grid">
                <Reveal delay={80} className="lp-discover-map">
                  <div className="lp-globe">
                    <div className="lp-globe-glow" aria-hidden="true" />
                    <NearView className="w-full h-full">
                    <Suspense fallback={<div className="w-full h-full" />}>
                      <NetworkGlobe fit="box" className="relative w-full h-full" kinds={focusKind ? { sibling: false, event: false, gemeinde: false, [focusKind]: true } : kinds} />
                    </Suspense>
                    </NearView>
                    <div className="lp-layers" role="group" aria-label="Ebenen der Weltkarte">
                      {LAYERS.map(({ key, icon: Icon, label }) => (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={kinds[key]}
                          className={`lp-layer ${kinds[key] ? 'is-on' : ''}`}
                          onClick={() => setKinds(k => ({ ...k, [key]: !k[key] }))}
                        >
                          <Icon size={15} aria-hidden="true" /> {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-center text-xs mt-4" style={{ color: 'var(--muted)' }}>
                    Symbolische Darstellung. Orte, Personen und Aktivitäten dienen der Illustration.
                  </p>
                </Reveal>

                <div className="lp-topics" role="list" aria-label="Sechs Wege, Menschen zu verbinden">
                  {TOPICS.map((t) => (
                    <Tilt
                      as="article"
                      key={t.title}
                      role="listitem"
                      tabIndex={0}
                      className="lp-topic"
                      max={7}
                      onPointerEnter={(e) => { if (e.pointerType !== 'touch') setFocusKind(t.kind || null) }}
                      onPointerLeave={() => setFocusKind(null)}
                      onFocus={() => setFocusKind(t.kind || null)}
                      onBlur={() => setFocusKind(null)}
                    >
                      <Photo name={t.img} alt={t.alt} sizes="(min-width: 1024px) 270px, 72vw" />
                      <div className="lp-topic-shade" aria-hidden="true" />
                      <div className="lp-topic-body">
                        <Pin emoji={t.emoji} pulse />
                        <h3>{t.title}</h3>
                        <p>{t.text}</p>
                      </div>
                    </Tilt>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Alles in einer App ───────────────────────────── */}
        <section className="lp-section lp-more" aria-labelledby="more-title" style={{ paddingTop: 40, paddingBottom: 40 }}>
          <div className="lp-wrap">
            <Reveal className="max-w-3xl">
              <p className="lp-eyebrow">Alles in einer App</p>
              <h2 id="more-title" className="lp-h2 mt-5">Was Oikos Connect <span className="lp-gold">noch kann.</span></h2>
            </Reveal>
            <ul className="lp-chips">
              {MORE.map(([Icon, label], i) => (
                <Reveal as="li" key={label} delay={(i % 5) * 60} className="lp-chip"><Icon size={18} aria-hidden="true" />{label}</Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Werte ────────────────────────────────────────── */}
        <section className="lp-section" aria-labelledby="values-title" style={{ paddingTop: 40 }}>
          <div className="lp-wrap">
            <Reveal className="max-w-3xl">
              <p className="lp-eyebrow">Worauf du dich verlassen kannst</p>
              <h2 id="values-title" className="lp-h2 mt-5">Ein Ort, an dem du <span className="lp-gold">aufatmen</span> kannst.</h2>
            </Reveal>
            <div className="lp-values">
              {VALUES.map(({ icon: Icon, title, text }, i) => (
                <Reveal key={title} delay={i * 90}>
                  <Tilt className="lp-card" max={5}>
                    <span className="lp-card-icon"><Icon size={22} aria-hidden="true" /></span>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </Tilt>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ── Download ─────────────────────────────────────── */}
        <section id="download" className="lp-section scroll-mt-16" aria-labelledby="download-title" style={{ paddingTop: 40 }}>
          <div className="lp-wrap">
            <Reveal className="max-w-3xl">
              <p className="lp-eyebrow">Loslegen</p>
              <h2 id="download-title" className="lp-h2 mt-5">Überall dabei. <span className="lp-gold">Ein Konto, alle Geräte.</span></h2>
            </Reveal>
            <div className="lp-dl">
              <Reveal>
                <div className="lp-card is-main">
                  <span className="lp-card-icon"><Monitor size={22} aria-hidden="true" /></span>
                  <h3>Web-App</h3>
                  <p className="flex-1">Direkt im Browser.</p>
                  <Link to="/auth?mode=register" className="lp-btn lp-btn-primary">
                    Jetzt starten <ArrowRight size={18} className="lp-arrow" aria-hidden="true" />
                  </Link>
                </div>
              </Reveal>
              <Reveal delay={90}>
                <div className="lp-card">
                  <span className="lp-card-icon"><Smartphone size={22} aria-hidden="true" /></span>
                  <h3>iPhone</h3>
                  <p className="flex-1">Im App Store.</p>
                  {APP_STORE_URL ? (
                    <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="lp-btn lp-btn-glass">
                      Im App Store laden<span className="sr-only"> (öffnet in neuem Tab)</span>
                    </a>
                  ) : (
                    <span className="lp-btn lp-btn-glass lp-soon" aria-disabled="true">Bald im App Store</span>
                  )}
                </div>
              </Reveal>
              <Reveal delay={180}>
                <div className="lp-card">
                  <span className="lp-card-icon"><Smartphone size={22} aria-hidden="true" /></span>
                  <h3>Android</h3>
                  <p className="flex-1">Bei Google Play.</p>
                  {PLAY_STORE_URL ? (
                    <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" className="lp-btn lp-btn-glass">
                      Bei Google Play laden<span className="sr-only"> (öffnet in neuem Tab)</span>
                    </a>
                  ) : (
                    <span className="lp-btn lp-btn-glass lp-soon" aria-disabled="true">Bald bei Google Play</span>
                  )}
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ── Abschluss ────────────────────────────────────── */}
        <section className="lp-band lp-final" aria-labelledby="final-title">
          <picture className="lp-band-media">
            <source media="(max-aspect-ratio: 4/5)" srcSet={`${IMG}final-tall-1080.webp`} />
            <img src={`${IMG}final-2400.webp`} srcSet={`${IMG}final-1400.webp 1400w, ${IMG}final-2400.webp 2400w`} sizes="100vw" alt="" loading="lazy" decoding="async" />
          </picture>
          <div className="lp-wrap lp-final-inner">
            <Reveal>
              <p className="lp-hand" aria-hidden="true">One Family. One Mission. One Oikos.</p>
              <h2 id="final-title" className="lp-display mt-5" style={{ fontSize: 'clamp(2.5rem, 7vw, 5.25rem)' }}>
                Werde Teil der <span className="lp-gold">Familie.</span>
              </h2>
              <blockquote className="lp-quote">
                „Denn wo zwei oder drei versammelt sind in meinem Namen, da bin ich mitten unter ihnen.“
                <footer className="mt-3 text-sm not-italic" style={{ fontFamily: 'var(--sans)', color: 'rgba(240,244,252,0.8)' }}>
                  Matthäus 18,20 (Lutherbibel)
                </footer>
              </blockquote>
              <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center">
                <Link to="/auth?mode=register" className="lp-btn lp-btn-primary lp-magnet" onPointerMove={magnet} onPointerLeave={unmagnet}>
                  Kostenlos starten <ArrowRight size={18} className="lp-arrow" aria-hidden="true" />
                </Link>
                <Link to="/auth" className="lp-btn lp-btn-glass">Ich habe schon ein Konto</Link>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="lp-footer" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="lp-wrap py-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img src="/landing/icon.webp" alt="" width="28" height="28" className="rounded-lg" />
            <span className="text-sm" style={{ color: 'var(--muted)' }}>© {new Date().getFullYear()} Oikos Connect · Kostenlos &amp; werbefrei</span>
          </div>
          {APP_STORE_URL && (
            <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="lp-btn lp-btn-glass lp-btn-sm">
              <Smartphone size={18} aria-hidden="true" /> Im App Store laden<span className="sr-only"> (öffnet in neuem Tab)</span>
            </a>
          )}
          <nav aria-label="Rechtliches" className="flex flex-wrap justify-center gap-x-6">
            <Link to="/impressum" className="lp-footlink">Impressum</Link>
            <Link to="/privacy" className="lp-footlink">Datenschutz</Link>
            <Link to="/terms" className="lp-footlink">Nutzungsbedingungen</Link>
            <Link to="/support" className="lp-footlink">Support</Link>
            <Link to="/auth" className="lp-footlink">Anmelden</Link>
          </nav>
        </div>
      </footer>
      {loginHref && <LoginPrompt href={loginHref} onClose={closeLogin} />}
    </div>
    </LoginPromptCtx.Provider>
  )
}
