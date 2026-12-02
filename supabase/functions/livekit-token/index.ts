// Erzeugt ein kurzlebiges LiveKit-Zugangstoken (JWT, HS256) für einen Raum.
// API-Key/Secret liegen nur hier (Edge-Function-Secrets), nie in der App.
// Secrets: LIVEKIT_URL (wss://…livekit.cloud), LIVEKIT_API_KEY, LIVEKIT_API_SECRET
import { json, corsHeaders } from '../_shared/cors.ts'
import { getUserId, serviceClient } from '../_shared/authUser.ts'

const TTL_SECONDS = 2 * 60 * 60

function b64url(input: ArrayBuffer | string) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input)
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function signJwt(payload: Record<string, unknown>, secret: string) {
  const data = `${b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${b64url(JSON.stringify(payload))}`
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  return `${data}.${b64url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)))}`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  const apiKey = Deno.env.get('LIVEKIT_API_KEY')
  const apiSecret = Deno.env.get('LIVEKIT_API_SECRET')
  const url = Deno.env.get('LIVEKIT_URL')
  if (!apiKey || !apiSecret || !url) return json({ error: 'not_configured' }, 500)

  const userId = await getUserId(req)
  if (!userId) return json({ error: 'unauthorized' }, 401)

  const { roomId, breakout } = await req.json().catch(() => ({}))
  if (typeof roomId !== 'string' || !/^[0-9a-f-]{36}$/i.test(roomId)) return json({ error: 'bad_room' }, 400)

  if (breakout != null && !/^b[1-9]$/.test(String(breakout))) return json({ error: 'bad_breakout' }, 400)

  const db = serviceClient()
  const { data: room } = await db.from('call_rooms').select('id, community_id, name, kind, visibility').eq('id', roomId).maybeSingle()
  if (!room) return json({ error: 'room_not_found' }, 404)

  if (room.visibility !== 'public') {
    if (!room.community_id) return json({ error: 'not_member' }, 403)
    const { data: member } = await db.from('community_members').select('user_id')
      .eq('community_id', room.community_id).eq('user_id', userId).maybeSingle()
    if (!member) return json({ error: 'not_member' }, 403)
  }

  const { data: profile } = await db.from('profiles').select('full_name, username, avatar_url').eq('id', userId).maybeSingle()
  const name = profile?.full_name || profile?.username || 'Oikos'

  const now = Math.floor(Date.now() / 1000)
  const token = await signJwt({
    iss: apiKey, sub: userId, name, nbf: now - 10, exp: now + TTL_SECONDS,
    metadata: JSON.stringify({ avatar: profile?.avatar_url || null }),
    video: { room: breakout ? `${room.id}~${breakout}` : room.id, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true },
  }, apiSecret)

  return json({ token, url, roomName: room.name, kind: room.kind })
})
