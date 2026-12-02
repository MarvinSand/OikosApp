import { Maximize2, X } from 'lucide-react'
import { usePassageText, DEFAULT_BIBLE_ID } from '../../hooks/useBible'
import { formatReferenceLabel } from '../../lib/bibleLink'
import { useT } from '../../i18n'

// Bibelstelle als Einblendung im unteren Teil des Raums: das Meeting bleibt oben sichtbar.
// „Groß“ öffnet die Stelle im Bibel-Tab (Vollbild, Raum läuft als Mini-Leiste weiter).
export default function StudyPassagePanel({ passage, onExpand, onClose }) {
  const { t } = useT()
  const { html, loading, error } = usePassageText(
    passage.bibleId || DEFAULT_BIBLE_ID, passage.book, passage.chapter, passage.verseStart, passage.verseEnd,
  )
  const label = formatReferenceLabel({ book: passage.book, chapter: passage.chapter, verseStart: passage.verseStart, verseEnd: passage.verseEnd })
  const ib = { width: 34, height: 34, borderRadius: 17, border: 'none', cursor: 'pointer', background: '#26323f', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }
  return (
    <div data-no-swipe-back style={{
      flex: '0 0 46%', minHeight: 0, display: 'flex', flexDirection: 'column', background: '#141d27',
      borderTop: '1px solid #26323f', borderRadius: '16px 16px 0 0', boxShadow: '0 -8px 24px rgba(0,0,0,.35)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px 6px 16px' }}>
        <span style={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>📖 {label}</span>
        <button aria-label={t('Bibel groß')} onClick={onExpand} style={ib}><Maximize2 size={16} /></button>
        <button aria-label={t('Schließen')} onClick={onClose} style={ib}><X size={16} /></button>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '2px 16px 12px' }}>
        {loading && <p style={{ opacity: .6, fontSize: 13 }}>{t('Lädt Bibeltext…')}</p>}
        {error && <p style={{ opacity: .6, fontSize: 13, fontStyle: 'italic' }}>{t('Bibeltext gerade nicht verfügbar – {ref} kann in der YouVersion-App nachgeschlagen werden.', { ref: label })}</p>}
        {!loading && !error && html && (
          <div className="bible-passage-content" style={{ fontFamily: 'Lora, serif', fontSize: 16, lineHeight: 1.7, color: '#fff' }} dangerouslySetInnerHTML={{ __html: html }} />
        )}
        {!loading && !error && !html && <p style={{ opacity: .6, fontSize: 13 }}>{t('Kein Text gefunden.')}</p>}
      </div>
    </div>
  )
}
