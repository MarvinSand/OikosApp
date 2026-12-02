import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Plus, Trash2, Video, Radio, Globe, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth'
import { useCommunities } from '../../hooks/useCommunities'
import { useCallSession } from '../../lib/callSession'
import { nextStudyDate, isStudyLive, formatStudyDate } from '../../lib/studySchedule'
import { formatRecurrenceLabel } from '../../lib/recurrence'
import StudyScheduleEditor, { emptySchedule, scheduleInvalid, scheduleToRow } from './StudyScheduleEditor'
import { useT } from '../../i18n'

// Tab „Bibelstudium“ im Bibel-Tab: Räume mit Terminen (wie Events), Leitung und Raumchat.
// Sichtbarkeit: nur für eine Community oder öffentlich für alle.
const SELECT = 'id, name, description, community_id, visibility, leader_id, created_by, schedule_weekday, schedule_time, schedule_tz, starts_at, ends_at, recurrence_freq, recurrence_interval, recurrence_weekdays, recurrence_end_date, recurrence_dates, communities(name)'

export default function BibleStudiesPanel() {
  const { user } = useAuth()
  const { t, lang } = useT()
  const navigate = useNavigate()
  const session = useCallSession()
  const { myCommunities } = useCommunities()
  const [studies, setStudies] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', communityId: '', visibility: 'community', withDate: true })
  const [sched, setSched] = useState(emptySchedule)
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
    const isPublic = form.visibility === 'public' || myCommunities.length === 0
    const communityId = isPublic ? null : (form.communityId || myCommunities[0]?.id)
    if (!form.name.trim() || (!isPublic && !communityId) || busy) return
    if (form.withDate && scheduleInvalid(sched)) return
    setBusy(true)
    const { error } = await supabase.from('call_rooms').insert({
      community_id: communityId, visibility: isPublic ? 'public' : 'community', name: form.name.trim().slice(0, 60), kind: 'video', created_by: user.id,
      is_study: true, leader_id: user.id, description: form.description.trim() || null,
      ...(form.withDate ? scheduleToRow(sched) : {}),
    })
    setBusy(false)
    if (!error) { setCreating(false); setForm(f => ({ ...f, name: '', description: '' })); setSched(emptySchedule()); load() }
  }
  async function remove(id) {
    await supabase.from('call_rooms').delete().eq('id', id)
    load()
  }

  const field = { padding: '10px 12px', borderRadius: 12, border: '1px solid var(--color-border)', background: 'var(--color-bg)', color: 'var(--color-text)', fontSize: 16, width: '100%' }
  const card = { background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 16, padding: 14 }

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      {!creating && (
        <button onClick={() => setCreating(true)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '12px', borderRadius: 14, border: 'none', cursor: 'pointer', background: '#3A5F8A', color: '#fff', fontWeight: 600 }}>
          <Plus size={18} /> {t('Bibelstudium erstellen')}
        </button>
      )}
      {creating && (
        <form onSubmit={create} style={{ ...card, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input style={field} value={form.name} maxLength={60} placeholder={t('Name, z. B. Montags-Bibelstunde')} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          <textarea style={{ ...field, minHeight: 60 }} value={form.description} maxLength={300} placeholder={t('Worum geht es? (optional)')} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          <div style={{ display: 'flex', gap: 6 }}>
            {[['community', t('Nur Community'), Users], ['public', t('Öffentlich für alle'), Globe]].map(([k, label, Icon]) => {
              const disabled = k === 'community' && myCommunities.length === 0
              const on = (myCommunities.length === 0 ? 'public' : form.visibility) === k
              return (
                <button key={k} type="button" disabled={disabled} onClick={() => setForm(f => ({ ...f, visibility: k }))} style={{
                  flex: 1, padding: '10px 6px', borderRadius: 12, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? .4 : 1,
                  border: `1.5px solid ${on ? 'var(--color-accent)' : 'var(--color-border)'}`, background: on ? 'var(--color-accent)' : 'var(--color-bg)',
                  color: on ? '#fff' : 'var(--color-text)', fontSize: 13, fontWeight: on ? 700 : 500, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                }}><Icon size={15} /> {label}</button>
              )
            })}
          </div>
          <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>
            {form.visibility === 'public' || myCommunities.length === 0
              ? t('Jeder in Oikos kann beitreten – auch ohne Community.') : t('Nur Mitglieder der gewählten Community sehen und betreten das Bibelstudium.')}
          </div>
          {form.visibility === 'community' && myCommunities.length > 0 && (
            <select style={field} value={form.communityId || myCommunities[0]?.id || ''} onChange={e => setForm(f => ({ ...f, communityId: e.target.value }))}>
              {myCommunities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--color-text)' }}>
            <input type="checkbox" checked={form.withDate} onChange={e => setForm(f => ({ ...f, withDate: e.target.checked }))} /> {t('Mit Termin')}
          </label>
          {form.withDate && <StudyScheduleEditor value={sched} onChange={setSched} />}
          <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>{t('Du bist die Leitung und steuerst die Bibelstelle für alle.')}</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={() => setCreating(false)} style={{ flex: 1, padding: 10, borderRadius: 12, border: '1px solid var(--color-border)', background: 'none', color: 'var(--color-text)', cursor: 'pointer' }}>{t('Abbrechen')}</button>
            <button type="submit" disabled={!form.name.trim() || busy || (form.withDate && scheduleInvalid(sched))} style={{ flex: 1, padding: 10, borderRadius: 12, border: 'none', background: '#3A5F8A', color: '#fff', cursor: 'pointer', opacity: form.name.trim() && !(form.withDate && scheduleInvalid(sched)) ? 1 : .5 }}>{t('Erstellen')}</button>
          </div>
        </form>
      )}

      {loaded && sorted.length === 0 && (
        <div style={{ textAlign: 'center', padding: 32, color: 'var(--color-text-tertiary)' }}>
          {t('Noch keine Bibelstudien. Erstelle das erste!')}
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
                <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>{s.visibility === 'public' ? t('Öffentlich') : s.communities?.name}</div>
                {s.description && <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>{s.description}</div>}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, fontSize: 13, color: live ? '#D64545' : 'var(--color-text-secondary)' }}>
                  {live ? <Radio size={14} /> : <CalendarDays size={14} />}
                  {live ? t('Läuft gerade / startet gleich')
                    : s.next ? `${t('Nächster Termin')}: ${formatStudyDate(s.next, lang)}` : t('Kein fester Termin')}
                </div>
                {formatRecurrenceLabel(s) && <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)' }}>{formatRecurrenceLabel(s)}</div>}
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
