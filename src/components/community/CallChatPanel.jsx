import { useEffect, useRef, useState, useCallback } from 'react'
import { Send } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth'
import { useT } from '../../i18n'

// Eigener Chat je Raum (Tabelle call_room_messages, Realtime). Dunkles Design passend zur Raumseite.
const SELECT = 'id, sender_id, text, created_at, profiles:sender_id(full_name, username)'

export default function CallChatPanel({ roomId }) {
  const { user } = useAuth()
  const { t } = useT()
  const [msgs, setMsgs] = useState([])
  const [text, setText] = useState('')
  const endRef = useRef(null)

  const load = useCallback(async () => {
    const { data } = await supabase.from('call_room_messages').select(SELECT)
      .eq('room_id', roomId).order('created_at', { ascending: false }).limit(100)
    if (data) setMsgs(data.reverse())
  }, [roomId])
  useEffect(() => { load() }, [load])

  useEffect(() => {
    const ch = supabase.channel(`call-chat-${roomId}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'call_room_messages', filter: `room_id=eq.${roomId}` }, async payload => {
        const { data } = await supabase.from('call_room_messages').select(SELECT).eq('id', payload.new.id).maybeSingle()
        if (data) setMsgs(m => (m.some(x => x.id === data.id) ? m : [...m, data]))
      }).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [roomId])

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [msgs.length])

  async function send(e) {
    e.preventDefault()
    const v = text.trim()
    if (!v) return
    setText('')
    const { data } = await supabase.from('call_room_messages')
      .insert({ room_id: roomId, sender_id: user.id, text: v }).select(SELECT).single()
    if (data) setMsgs(m => (m.some(x => x.id === data.id) ? m : [...m, data]))
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {msgs.length === 0 && <div style={{ opacity: .5, textAlign: 'center', marginTop: 24, fontSize: 13 }}>{t('Noch keine Nachrichten')}</div>}
        {msgs.map(m => {
          const mine = m.sender_id === user?.id
          return (
            <div key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%' }}>
              {!mine && <div style={{ fontSize: 11, opacity: .6, marginBottom: 2 }}>{m.profiles?.full_name || m.profiles?.username || '…'}</div>}
              <div style={{ background: mine ? '#3A5F8A' : '#2a3745', color: '#fff', borderRadius: 14, padding: '7px 12px', fontSize: 14, wordBreak: 'break-word' }}>{m.text}</div>
            </div>
          )
        })}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} style={{ display: 'flex', gap: 8, padding: '8px 12px' }}>
        <input value={text} onChange={e => setText(e.target.value)} maxLength={1000} placeholder={t('Nachricht …')}
          style={{ flex: 1, padding: '10px 12px', borderRadius: 20, border: 'none', background: '#1c2733', color: '#fff', fontSize: 16 }} />
        <button type="submit" aria-label={t('Senden')} disabled={!text.trim()}
          style={{ width: 42, height: 42, borderRadius: 21, border: 'none', background: '#3A5F8A', color: '#fff', opacity: text.trim() ? 1 : .5, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Send size={18} /></button>
      </form>
    </div>
  )
}
