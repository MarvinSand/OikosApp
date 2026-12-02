import BibleReader from './BibleReader'

// Bibel als Fenster im unteren Teil des Raums: derselbe Reader wie im Bibel-Tab
// (Verse markieren, Farben, Notizen, Übersetzung wechseln), das Meeting bleibt oben sichtbar.
export default function StudyPassagePanel({ passage, onExpand, onClose }) {
  return (
    <div data-no-swipe-back style={{
      flex: '0 0 56%', minHeight: 0, display: 'flex', flexDirection: 'column', position: 'relative', background: 'var(--color-bg)',
      borderTop: '1px solid #26323f', borderRadius: '16px 16px 0 0', boxShadow: '0 -8px 24px rgba(0,0,0,.35)', overflow: 'hidden',
      color: 'var(--color-text)',
    }}>
      <BibleReader embedded initial={passage} onExpand={onExpand} onClose={onClose} />
    </div>
  )
}
