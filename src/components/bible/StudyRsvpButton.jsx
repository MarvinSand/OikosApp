import { Check, Users } from 'lucide-react'
import { useT } from '../../i18n'

// „Ich bin dabei“ + Zähler für den nächsten Termin eines Bibelstudiums.
export default function StudyRsvpButton({ going, count, onToggle, compact }) {
  const { t } = useT()
  return (
    <button onClick={e => { e.stopPropagation(); onToggle() }} style={{
      display: 'inline-flex', alignItems: 'center', gap: 6, padding: compact ? '5px 10px' : '10px 16px', borderRadius: 999, cursor: 'pointer',
      fontSize: compact ? 12 : 14, fontWeight: 700, border: `1.5px solid ${going ? '#5BC0F8' : 'var(--color-border)'}`,
      background: going ? 'rgba(91,192,248,.18)' : 'var(--color-bg)', color: going ? '#5BC0F8' : 'var(--color-text)',
    }}>
      {going ? <Check size={compact ? 13 : 16} /> : <Users size={compact ? 13 : 16} />}
      {going ? t('Ich bin dabei') : t('Zusagen')}{count > 0 ? ` · ${count}` : ''}
    </button>
  )
}
