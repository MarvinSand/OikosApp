import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { UserPlus, Check } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useFriendships } from '../../hooks/useFriendships'
import { supabase } from '../../lib/supabase'
import { readCache, writeCache } from '../../lib/swrCache'
import { profilePreviewState } from '../../lib/profilePreview'
import { useT } from '../../i18n'

const LIMIT = 12

function initialsOf(name) {
  const letters = (name || '?').trim().split(/\s+/)
    .map(w => Array.from(w).find(ch => /[\p{L}\p{N}]/u.test(ch)) || '').join('')
  return Array.from(letters).slice(0, 2).join('').toUpperCase() || '?'
}

// Personenvorschläge unter der Bio (Profil-Tab): zuerst die mit den meisten
// gemeinsamen Geschwistern (RPC get_sibling_directory – ohne bereits Verbundene,
// eigene Person und geblockte Paare). Horizontal wischbar, Tipp öffnet das Profil.
export default function SuggestedPeople() {
  const { t } = useT()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { getFriendshipStatus, sendRequest } = useFriendships()
  const [cached] = useState(() => readCache(user?.id, 'profileSuggestions'))
  const [rows, setRows] = useState(cached ?? [])
  const [sentIds, setSentIds] = useState(new Set())
  const [sendingId, setSendingId] = useState(null)

  useEffect(() => {
    if (!user) return
    let alive = true
    supabase.rpc('get_sibling_directory', { p_sort: 'mutual', p_query: null, p_limit: LIMIT, p_offset: 0 })
      .then(({ data, error }) => {
        if (!alive || error) return
        setRows(data || [])
        writeCache(user.id, 'profileSuggestions', data || [])
      })
    return () => { alive = false }
  }, [user?.id])

  async function add(id) {
    setSendingId(id)
    try { await sendRequest(id); setSentIds(prev => new Set(prev).add(id)) } catch { /* erneut versuchbar */ }
    finally { setSendingId(null) }
  }

  const list = rows.filter(p => p.id !== user?.id && getFriendshipStatus(p.id) !== 'friends')
  if (list.length === 0) return null

  return (
    <div style={{ marginTop: 14 }}>
      <p style={{ fontFamily: 'Lora, serif', fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: '0 0 8px' }}>
        {t('Vorgeschlagen für dich')}
      </p>
      <div className="hide-scrollbar" style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }} data-no-swipe-back>
        {list.map(p => {
          const name = p.full_name || p.username || '?'
          const n = p.mutual_count || 0
          const status = sentIds.has(p.id) ? 'sent' : getFriendshipStatus(p.id)
          return (
            <div key={p.id} style={{ width: 138, flexShrink: 0, padding: '12px 10px', borderRadius: 16, backgroundColor: 'var(--color-bg-secondary)', border: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <button onClick={() => navigate(`/user/${p.id}`, { state: profilePreviewState(p) })} style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                {p.avatar_url ? (
                  <img src={p.avatar_url} alt="" width={56} height={56} loading="lazy" style={{ borderRadius: '50%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ width: 56, height: 56, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: p.is_christian === false ? 'var(--color-warm-1)' : 'var(--color-accent)', color: p.is_christian === false ? 'var(--color-bg)' : '#fff', fontFamily: 'Lora, serif', fontWeight: 700, fontSize: 20 }}>{initialsOf(name)}</div>
                )}
                <span style={{ marginTop: 8, maxWidth: '100%', fontFamily: 'Lora, serif', fontSize: 13.5, fontWeight: 700, color: 'var(--color-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                <span style={{ marginTop: 2, minHeight: 15, fontFamily: 'Lora, serif', fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                  {n === 0 ? '' : n === 1 ? t('1 gemeinsames Geschwister') : t('{n} gemeinsame Geschwister', { n })}
                </span>
              </button>
              {status === 'sent' ? (
                <span style={{ marginTop: 8, display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: 'Lora, serif', fontSize: 12, fontWeight: 600, color: 'var(--color-text-muted)', padding: '7px 0' }}><Check size={12} />{t('Angefragt')}</span>
              ) : status === 'received' ? (
                <button onClick={() => navigate(`/user/${p.id}`, { state: profilePreviewState(p) })} style={btn}>{t('Anfrage erhalten')}</button>
              ) : (
                <button onClick={() => add(p.id)} disabled={sendingId === p.id} style={{ ...btn, opacity: sendingId === p.id ? 0.6 : 1 }}>
                  <UserPlus size={13} />{' '}{t('Verbinden')}
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

const btn = {
  marginTop: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, width: '100%',
  padding: '7px 8px', borderRadius: 999, border: 'none', backgroundColor: 'var(--color-accent)', color: '#fff',
  fontFamily: 'Lora, serif', fontSize: 12, fontWeight: 700, cursor: 'pointer',
}
