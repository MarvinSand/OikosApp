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

function Face({ p, size, ring }) {
  const name = p.full_name || p.username || '?'
  const base = { width: size, height: size, borderRadius: '50%', flexShrink: 0, boxSizing: 'border-box', border: ring ? '2px solid var(--color-bg-secondary)' : 'none' }
  if (p.avatar_url) return <img src={p.avatar_url} alt="" width={size} height={size} loading="lazy" decoding="async" style={{ ...base, objectFit: 'cover', display: 'block' }} />
  return (
    <div style={{ ...base, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: p.is_christian === false ? 'var(--color-warm-1)' : 'var(--color-accent)', color: p.is_christian === false ? 'var(--color-bg)' : '#fff', fontFamily: 'Lora, serif', fontWeight: 700, fontSize: size * 0.36 }}>{initialsOf(name)}</div>
  )
}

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
    <div style={{ marginTop: 18 }}>
      <p style={{ fontFamily: 'Lora, serif', fontSize: 15, fontWeight: 700, color: 'var(--color-text)', margin: '0 0 10px' }}>
        {t('Vorgeschlagen für dich')}
      </p>
      <div className="hide-scrollbar" style={{ display: 'flex', gap: 12, overflowX: 'auto', padding: '2px 2px 8px', scrollSnapType: 'x proximity' }} data-no-swipe-back>
        {list.map(p => {
          const name = p.full_name || p.username || '?'
          const mutual = (p.mutual_people || []).slice(0, 3)
          const n = p.mutual_count || 0
          const status = sentIds.has(p.id) ? 'sent' : getFriendshipStatus(p.id)
          const open = () => navigate(`/user/${p.id}`, { state: profilePreviewState(p) })
          return (
            <div key={p.id} style={{ width: 160, flexShrink: 0, scrollSnapAlign: 'start', padding: '16px 12px 12px', borderRadius: 20, backgroundColor: 'var(--color-bg-secondary)', border: '1px solid var(--color-border)', boxShadow: '0 4px 14px rgba(0,0,0,0.08)', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <button onClick={open} style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                <span style={{ padding: 3, borderRadius: '50%', border: '2px solid var(--color-accent)', display: 'flex' }}>
                  <Face p={p} size={64} />
                </span>
                <span style={{ marginTop: 10, maxWidth: '100%', fontFamily: 'Lora, serif', fontSize: 14.5, fontWeight: 700, color: 'var(--color-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                <span style={{ marginTop: 2, maxWidth: '100%', fontFamily: 'Lora, serif', fontSize: 11.5, color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minHeight: 15 }}>
                  {p.username ? `@${p.username}` : ''}
                </span>
              </button>
              <div style={{ marginTop: 10, minHeight: 36, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                {n > 0 && (
                  <>
                    <span style={{ display: 'flex' }}>
                      {mutual.map((m, i) => (
                        <span key={m.id} style={{ marginLeft: i === 0 ? 0 : -9, display: 'flex' }}><Face p={m} size={22} ring /></span>
                      ))}
                    </span>
                    <span style={{ fontFamily: 'Lora, serif', fontSize: 11.5, fontWeight: 600, color: 'var(--color-accent-dark)' }}>
                      {n === 1 ? t('1 gemeinsames Geschwister') : t('{n} gemeinsame Geschwister', { n })}
                    </span>
                  </>
                )}
              </div>
              {status === 'sent' ? (
                <span style={{ ...btn, backgroundColor: 'transparent', border: '1px solid var(--color-border)', color: 'var(--color-text-muted)', cursor: 'default' }}><Check size={13} />{t('Angefragt')}</span>
              ) : status === 'received' ? (
                <button onClick={open} style={btn}>{t('Anfrage erhalten')}</button>
              ) : (
                <button onClick={() => add(p.id)} disabled={sendingId === p.id} style={{ ...btn, opacity: sendingId === p.id ? 0.6 : 1 }}>
                  <UserPlus size={14} />{' '}{t('Verbinden')}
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
  marginTop: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, width: '100%', boxSizing: 'border-box',
  padding: '9px 8px', borderRadius: 999, border: 'none', backgroundColor: 'var(--color-accent)', color: '#fff',
  fontFamily: 'Lora, serif', fontSize: 12.5, fontWeight: 700, cursor: 'pointer',
}
