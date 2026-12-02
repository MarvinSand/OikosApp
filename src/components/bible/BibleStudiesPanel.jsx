import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Plus, Trash2, Video, Radio } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth'
import { useCommunities } from '../../hooks/useCommunities'
import { useCallSession } from '../../lib/callSession'
import { nextStudyDate, isStudyLive, formatStudyDate, WEEKDAYS_DE } from '../../lib/studySchedule'
import { useT } from '../../i18n'

// Tab „Bible Studies“ im Bibel-Tab: Räume mit festem Wochentermin, Leitung und Raumchat.
const SELECT = 'id, name, description, community_id, leader_id, created_by, schedule_weekday, schedule_time, schedule_tz, communities(name)'

export default function BibleStudiesPanel() {
  const { user } = useAuth()
  const { t, lang } = useT()
  const navigate = useNavigate()
  const session = useCallSession()
  const { myCommunities } = useCommunities()
  const [studies, setStudies] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', communityId: '', weekday: 1, time: '20:30', fixed: true })
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data } = await supabase.from('call_rooms').select(SELECT).eq('is_study', true)
    if (data) setStudies(data)
    setLoaded(true)
  }, [])
  useEffect(() => { load() }, [load])

  const sorted = useMemo(() => {
    const now = new Date()
    return studies.map(s => ({ ...s, next: nextStudyDate(s, now) }))
      .sort((a, b) => (a.next?.getTime() ?? Infinity) - (b.next?.getTime() ?? Infinity))
  }, [studies])

  async function create(e) {
    e.preventDefault()
    const communityId = form.communityId || myCommunities[0]?.id
    if (!form.name.trim() || !communityId || busy) return
    setBusy(true)
    const { error } = await supabase.from('call_rooms').insert({
      community_id: communityId, name: form.name.trim().slice(0, 60), kind: 'video', created_by: user.id,
      is_study: true, leader_id: user.id, description: form.description.trim() || null,
      schedule_weekday: form.fixed ? +form.weekday : null, schedule_time: form.fixed ? form.time : null,
      schedule_tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin',
    })
    setBusy(false)
    if (!error) { setCreating(false); setForm(f => ({ ...f, name: '', description: '' })); load() }
  }
  async function remove(id) {
    await supabase.from('call_rooms').delete().eq('id', id)
    load()
  }

  const field = { padding: '10px 12px', borderRadius: 12, border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--color-text)', fontSize: 16, width: '100%' }
  const card = { background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 16, padding: 14 }

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      {myCommunities.length > 0 && !creating && (
        <button onClick={() => setCreating(true)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '12px', borderRadius: 14, border: 'none', cursor: 'pointer', background: '#3A5F8A', color: '#fff', fontWeight: 600 }}>
          <Plus size={18} /> {t('Bible Study erstellen')}
        </button>
      )}
      {creating && (
        <form onSubmit={create} style={{ ...card, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input style={field} value={form.name} maxLength={60} placeholder={t('Name, z. B. Montags-Bibelstunde')} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          <textarea style={{ ...field, minHeight: 60 }} value={form.description} maxLength={300} placeholder={t('Worum geht es? (optional)')} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          <select style={field} value={form.communityId || myCommunities[0]?.id || ''} onChange={e => setForm(f => ({ ...f, communityId: e.target.value }))}>
            {myCommunities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--color-text)' }}>
            <input type="checkbox" checked={form.fixed} onChange={e => setForm(f => ({ ...f, fixed: e.target.checked }))} /> {t('Fester wöchentlicher Termin')}
          </label>
          {form.fixed && (
            <div style={{ display: 'flex', gap: 8 }}>
              <select style={field} value={form.weekday} onChange={e => setForm(f => ({ ...f, weekday: e.target.value }))}>
                {[1, 2, 3, 4, 5, 6, 0].map(d => <option key={d} value={d}>{WEEKDAYS_DE[d]}</option>)}
              </select>
              <input style={field} type="time" value={form.time} onChange={e => setForm(f => ({ ...f, time: e.target.value }))} />
            </div>
          )}
          <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>{t('Du bist die Leitung und steuerst die Bibelstelle für alle.')}</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={() => setCreating(false)} style={{ flex: 1, padding: 10, borderRadius: 12, border: '1px solid var(--color-border)', background: 'none', color: 'var(--color-text)', cursor: 'pointer' }}>{t('Abbrechen')}</button>
            <button type="submit" disabled={!form.name.trim() || busy} style={{ flex: 1, padding: 10, borderRadius: 12, border: 'none', background: '#3A5F8A', color: '#fff', cursor: 'pointer', opacity: form.name.trim() ? 1 : .5 }}>{t('Erstellen')}</button>
          </div>
        </form>
      )}

      {loaded && sorted.length === 0 && (
        <div style={{ textAlign: 'center', padding: 32, color: 'var(--color-text-tertiary)' }}>
          {myCommunities.length === 0 ? t('Tritt einer Community bei, um Bible Studies zu starten.') : t('Noch keine Bible Studies. Erstelle die erste!')}
        </div>
      )}

      {sorted.map(s => {
        const live = isStudyLive(s)
        const inRoom = session.roomId === s.id && session.status !== 'idle'
        return (
          <div key={s.id} style={card}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: '#3A5F8A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Video size={20} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>{s.name}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>{s.communities?.name}</div>
                {s.description && <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>{s.description}</div>}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, fontSize: 13, color: live ? '#D64545' : 'var(--color-text-secondary)' }}>
                  {live ? <Radio size={14} /> : <CalendarDays size={14} />}
                  {live ? t('Läuft gerade / startet gleich')
                    : s.next ? `${t('Nächster Termin')}: ${formatStudyDate(s.next, lang)}` : t('Kein fester Termin')}
                </div>
                {s.schedule_weekday != null && <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)' }}>{t('Jede Woche')} {WEEKDAYS_DE[s.schedule_weekday]} {s.schedule_time}</div>}
              </div>
              {(s.leader_id === user?.id || s.created_by === user?.id) && (
                <button aria-label={t('Löschen')} onClick={() => remove(s.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-tertiary)' }}><Trash2 size={18} /></button>
              )}
            </div>
            <button onClick={() => navigate(`/call/${s.id}`)} style={{ marginTop: 10, width: '100%', padding: 10, borderRadius: 12, border: 'none', cursor: 'pointer', background: live || inRoom ? '#3A5F8A' : 'var(--color-bg-secondary)', color: live || inRoom ? '#fff' : 'var(--color-text)', fontWeight: 600 }}>
              {inRoom ? t('Zum Raum') : t('Beitreten')}
            </button>
          </div>
        )
      })}
    </div>
  )
}
