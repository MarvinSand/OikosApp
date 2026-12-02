import { useState, lazy, Suspense } from 'react'
import { BookOpen, Share2 } from 'lucide-react'
import { publishPassage } from '../../lib/callSession'
import { getLocalReadingPosition } from '../../hooks/useBible'
import { DEFAULT_BIBLE_ID } from '../../hooks/useBible'
import { useToast } from '../../context/ToastContext'
import { useT } from '../../i18n'

const BookChapterPicker = lazy(() => import('./BookChapterPicker'))

export function currentBibleId() {
  try { return getLocalReadingPosition()?.bibleId || localStorage.getItem('oikos_bible_version_id') || DEFAULT_BIBLE_ID } catch { return DEFAULT_BIBLE_ID }
}

// Buttons des Leiters in der Raumseite: Stelle wählen / meine Stelle teilen.
export default function StudyLeaderControls() {
  const { t } = useT()
  const { showToast } = useToast()
  const [picking, setPicking] = useState(false)
  const pos = getLocalReadingPosition()
  const btn = { display: 'flex', alignItems: 'center', gap: 6, padding: '9px 14px', borderRadius: 999, border: 'none', cursor: 'pointer', background: '#3A5F8A', color: '#fff', fontSize: 14 }

  async function share(book, chapter, verse) {
    await publishPassage({ bibleId: currentBibleId(), book, chapter, verseStart: verse ?? null })
    showToast(t('Stelle an alle gesendet'))
  }

  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', padding: '4px 12px' }}>
      <button style={btn} onClick={() => setPicking(true)}><BookOpen size={16} /> {t('Stelle öffnen')}</button>
      {pos?.book && <button style={btn} onClick={() => share(pos.book, pos.chapter)}><Share2 size={16} /> {t('Meine Stelle teilen')}</button>}
      {picking && (
        <Suspense fallback={null}>
          <div style={{ position: 'fixed', inset: 0, zIndex: 70 }}>
            <BookChapterPicker
              currentBook={pos?.book || 'JHN'} currentChapter={pos?.chapter || 1} bibleId={currentBibleId()}
              onSelect={(book, chapter, verse) => { setPicking(false); share(book, chapter, verse) }}
              onClose={() => setPicking(false)}
            />
          </div>
        </Suspense>
      )}
    </div>
  )
}
