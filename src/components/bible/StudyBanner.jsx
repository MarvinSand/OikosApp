import { useNavigate } from 'react-router-dom'
import { Users, Share2, Radio } from 'lucide-react'
import { useCallSession, setFollow, publishPassage, isStudyLeader, setVerseSync } from '../../lib/callSession'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../context/ToastContext'
import { useT } from '../../i18n'

// Leiste im Bibel-Reader, solange man in einer Bibelstudium ist: Folgen an/aus,
// zurück zum Raum, und für die Leitung „Diese Stelle teilen“.
export default function StudyBanner({ book, chapter, bibleId }) {
  const s = useCallSession()
  const { user } = useAuth()
  const { showToast } = useToast()
  const { t } = useT()
  const navigate = useNavigate()
  if (s.status === 'idle' || !s.meta?.isStudy) return null
  const isLeader = isStudyLeader(s.meta, user?.id)
  const chip = on => ({ padding: '5px 10px', borderRadius: 999, border: '1px solid var(--color-border)', fontSize: 12, cursor: 'pointer', background: on ? 'var(--color-accent-light)' : 'var(--color-surface)', color: 'var(--color-text)', display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' })
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 0 8px', overflowX: 'auto' }} data-no-swipe-back>
      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text)', whiteSpace: 'nowrap' }}>📖 {s.meta.name}</span>
      {isLeader ? (
        <>
          <button style={chip(true)} onClick={async () => { await publishPassage({ bibleId, book, chapter }); showToast(t('Stelle an alle gesendet')) }}>
            <Share2 size={12} /> {t('Diese Stelle teilen')}
          </button>
          <button style={chip(s.verseSync)} onClick={() => setVerseSync(!s.verseSync)} title={t('Ausgewählte Verse live für alle zeigen')}>
            <Radio size={12} /> {s.verseSync ? t('Live: an') : t('Live teilen')}
          </button>
        </>
      ) : (
        <button style={chip(s.follow)} onClick={() => setFollow(!s.follow)}>{s.follow ? t('Folgen: an') : t('Folgen: aus')}</button>
      )}
      <button style={chip(false)} onClick={() => navigate(`/call/${s.roomId}`)}><Users size={12} /> {t('Zum Raum')}</button>
    </div>
  )
}
