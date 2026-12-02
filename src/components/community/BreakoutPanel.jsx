import { useState } from 'react'
import { X } from 'lucide-react'
import { useT } from '../../i18n'
import { getMainRoom, joinBreakout, leaveBreakout, startBreakouts, endBreakouts } from '../../lib/callSession'

const num = id => Number(String(id).slice(1))

// Gruppenräume (Breakouts): Leitung verteilt zufällig, Mitglieder wechseln automatisch.
export default function BreakoutPanel({ breakout, myGroup, onClose }) {
  const { t } = useT()
  const [count, setCount] = useState(2)
  const room = getMainRoom()
  const names = {}
  if (room) {
    names[room.localParticipant.identity] = t('Du')
    room.remoteParticipants.forEach(p => { names[p.identity] = p.name || p.identity })
  }
  const bt = { border: 'none', borderRadius: 999, padding: '8px 14px', cursor: 'pointer', fontSize: 13, background: '#3A5F8A', color: '#fff' }
  const bg = { ...bt, background: '#26323f' }
  return (
    <div style={{ position: 'absolute', left: 12, right: 12, bottom: 8, maxHeight: '70%', overflowY: 'auto', background: '#1c2733', borderRadius: 14, padding: 14, boxShadow: '0 6px 24px rgba(0,0,0,.5)', zIndex: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}>
        <b style={{ flex: 1 }}>{t('Gruppenräume')}</b>
        <button aria-label={t('Schließen')} onClick={onClose} style={{ ...bg, padding: 6 }}><X size={16} /></button>
      </div>
      {!breakout ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14 }}>{t('Anzahl Gruppen')}</span>
          <button style={bg} onClick={() => setCount(c => Math.max(2, c - 1))}>−</button>
          <b>{count}</b>
          <button style={bg} onClick={() => setCount(c => Math.min(9, c + 1))}>+</button>
          <button style={bt} onClick={() => { startBreakouts(count); onClose() }}>{t('Zufällig verteilen')}</button>
        </div>
      ) : (
        <>
          {breakout.groups.map(g => (
            <div key={g.id} style={{ padding: '6px 0', borderTop: '1px solid #26323f' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <b style={{ flex: 1, fontSize: 14 }}>{t('Gruppe')} {num(g.id)}</b>
                {myGroup === g.id
                  ? <span style={{ fontSize: 12, opacity: .7 }}>{t('Du bist hier')}</span>
                  : <button style={bg} onClick={() => joinBreakout(g.id)}>{t('Beitreten')}</button>}
              </div>
              <div style={{ fontSize: 12, opacity: .7 }}>{g.members.map(id => names[id] || '…').join(', ') || '–'}</div>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            {myGroup && <button style={bg} onClick={() => leaveBreakout()}>{t('Hauptraum')}</button>}
            <button style={{ ...bt, background: '#8a3a3a' }} onClick={() => { endBreakouts(); onClose() }}>{t('Alle zurückholen')}</button>
          </div>
        </>
      )}
    </div>
  )
}
