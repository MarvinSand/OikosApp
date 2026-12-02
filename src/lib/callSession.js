import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'

// Globale Anruf-Sitzung (LiveKit). Die Verbindung gehört nicht der Seite
// /call/:id, sondern lebt in diesem Modul – so bleibt man im Raum (Audio,
// Mini-Leiste), während man z. B. im Bibel-Tab liest. Remote-Audio wird hier
// abgespielt, Video rendert nur die Raum-Seite.

const initial = {
  status: 'idle', // idle | connecting | connected
  roomId: null,
  meta: null, // { name, kind, isStudy, leaderId, leaderIds, communityId }
  passage: null, // { bibleId, book, chapter, verseStart?, verseEnd?, seq, own? }
  follow: true,
  verseSync: false, // Leitung: ausgewählte Verse für alle mitsenden
  syncedView: null, // { book, chapter, verses[], off?, seq } von der Leitung
  error: '',
  rev: 0,
}
let state = initial
let room = null
let joinToken = 0
let passageSeq = 0
let viewSeq = 0
const subs = new Set()
const audioEls = new Map()

function emit(patch = {}) {
  state = { ...state, ...patch, rev: state.rev + 1 }
  subs.forEach(f => f())
}
const subscribe = f => { subs.add(f); return () => subs.delete(f) }
export const useCallSession = () => useSyncExternalStore(subscribe, () => state)
export const getCallRoom = () => room

// Haupt-Leiter oder weiterer Leiter
const nums = a => (Array.isArray(a) ? a : []).map(Number).filter(Number.isFinite)

export function isStudyLeader(meta, userId) {
  return !!meta?.isStudy && !!userId && (meta.leaderId === userId || (meta.leaderIds || []).includes(userId))
}

function dropAudio() {
  audioEls.forEach(el => { el.remove() })
  audioEls.clear()
}

export async function joinCall(roomId) {
  if (state.roomId === roomId && (state.status === 'connected' || state.status === 'connecting')) return
  if (room) await leaveCall()
  const token = ++joinToken
  emit({ status: 'connecting', roomId, meta: null, passage: null, verseSync: false, syncedView: null, error: '' })
  try {
    const [rowRes, tokRes] = await Promise.all([
      supabase.from('call_rooms')
        .select('id, name, kind, is_study, leader_id, leader_ids, live_passage, community_id').eq('id', roomId).maybeSingle(),
      supabase.functions.invoke('livekit-token', { body: { roomId } }),
    ])
    const tok = tokRes.data
    if (tokRes.error || !tok?.token) throw new Error(tok?.error || tokRes.error?.message || 'token')
    if (token !== joinToken) return
    const row = rowRes.data
    const meta = {
      name: row?.name || tok.roomName || '', kind: row?.kind || tok.kind || 'video',
      isStudy: !!row?.is_study, leaderId: row?.leader_id || null, leaderIds: row?.leader_ids || [], communityId: row?.community_id || null,
    }

    // livekit-client erst beim Beitreten laden (nicht im Start-Bundle)
    const { Room, RoomEvent, VideoPresets } = await import('livekit-client')
    if (token !== joinToken) return
    const r = new Room({
      adaptiveStream: true,
      dynacast: true,
      videoCaptureDefaults: { resolution: VideoPresets.h360.resolution, facingMode: 'user' },
      publishDefaults: { simulcast: true, videoSimulcastLayers: [VideoPresets.h180, VideoPresets.h360] },
    })
    const touch = () => emit()
    ;[RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.TrackMuted,
      RoomEvent.TrackUnmuted, RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished,
      RoomEvent.ActiveSpeakersChanged, RoomEvent.TrackPublished, RoomEvent.TrackUnpublished,
    ].forEach(e => r.on(e, touch))
    r.on(RoomEvent.TrackSubscribed, (track, pub, p) => {
      if (track.kind === 'audio') {
        const el = track.attach()
        el.style.display = 'none'
        document.body.appendChild(el)
        audioEls.set(`${p.identity}:${pub.trackSid}`, el)
      }
      emit()
    })
    r.on(RoomEvent.TrackUnsubscribed, (track, pub, p) => {
      if (track.kind === 'audio') {
        track.detach().forEach(el => el.remove())
        audioEls.delete(`${p.identity}:${pub.trackSid}`)
      }
      emit()
    })
    r.on(RoomEvent.DataReceived, (payload, participant, _kind, topic) => {
      if (!topic?.startsWith('study-')) return
      // Nur Nachrichten der Leitung (Haupt-Leiter oder ernannte Leiter) übernehmen.
      if (!isStudyLeader(state.meta, participant?.identity)) return
      try {
        const p = JSON.parse(new TextDecoder().decode(payload))
        if (topic === 'study-passage') {
          if (typeof p?.book === 'string' && Number.isFinite(+p.chapter)) {
            emit({ passage: { bibleId: p.bibleId || null, book: p.book, chapter: +p.chapter, verseStart: p.verseStart ?? null, verseEnd: p.verseEnd ?? null, seq: ++passageSeq } })
          }
        } else if (topic === 'study-view') {
          if (p?.off) emit({ syncedView: { off: true, seq: ++viewSeq } })
          else if (typeof p?.book === 'string' && Number.isFinite(+p.chapter)) {
            emit({ syncedView: { book: p.book, chapter: +p.chapter, verses: nums(p.verses), added: nums(p.added), removed: nums(p.removed), seq: ++viewSeq } })
          }
        } else if (topic === 'study-leaders' && Array.isArray(p?.leaderIds)) {
          emit({ meta: { ...state.meta, leaderIds: p.leaderIds.filter(x => typeof x === 'string') } })
        }
      } catch { /* ungültige Nachricht ignorieren */ }
    })
    r.on(RoomEvent.Disconnected, () => {
      if (room !== r) return
      room = null
      dropAudio()
      emit({ ...initial, rev: state.rev })
    })

    room = r
    state = { ...state, meta }
    await r.connect(tok.url, tok.token)
    if (token !== joinToken) { r.disconnect(); return }
    await r.localParticipant.setMicrophoneEnabled(true).catch(() => {})
    if (meta.kind !== 'audio') await r.localParticipant.setCameraEnabled(true).catch(() => {})
    // Spät Beigetretene sehen die aktuelle Stelle (ohne automatisches Springen, seq 0).
    const live = row?.live_passage
    emit({ status: 'connected', passage: live?.book ? { ...live, seq: 0 } : null })
  } catch (e) {
    if (token !== joinToken) return
    if (room) { room.removeAllListeners(); room.disconnect(); room = null }
    dropAudio()
    emit({ status: 'idle', roomId: null, error: String(e.message || e) })
  }
}

export async function leaveCall() {
  joinToken++
  const r = room
  room = null
  dropAudio()
  if (r) { r.removeAllListeners(); await r.disconnect().catch(() => {}) }
  emit({ ...initial, rev: state.rev })
}

export const setFollow = follow => emit({ follow })

export async function toggleMic() {
  if (!room) return
  await room.localParticipant.setMicrophoneEnabled(!room.localParticipant.isMicrophoneEnabled).catch(() => {})
  emit()
}
export async function toggleCam() {
  if (!room) return
  await room.localParticipant.setCameraEnabled(!room.localParticipant.isCameraEnabled).catch(() => {})
  emit()
}

// Nur der Leiter: Stelle an alle senden und für Spätbeitretende speichern.
export async function publishPassage({ bibleId, book, chapter, verseStart = null, verseEnd = null }) {
  if (!room || !state.roomId) return false
  const p = { bibleId: bibleId ? String(bibleId) : null, book, chapter: +chapter, verseStart, verseEnd }
  await room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(p)), { reliable: true, topic: 'study-passage' })
  supabase.from('call_rooms').update({ live_passage: p }).eq('id', state.roomId).then(() => {})
  emit({ passage: { ...p, seq: ++passageSeq, own: true } })
  return true
}

function sendStudyData(topic, payload) {
  if (!room) return Promise.resolve()
  return room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(payload)), { reliable: true, topic }).catch(() => {})
}

// Leitung: ausgewählte Verse/Kapitel live an alle senden (nur wenn „Live teilen“ aktiv ist).
export function setVerseSync(on) {
  emit({ verseSync: !!on })
  if (!on) sendStudyData('study-view', { off: true })
}
export function publishStudyView({ book, chapter, verses, added = [], removed = [] }) {
  return sendStudyData('study-view', { book, chapter: +chapter, verses, added, removed })
}

// Leitung: weitere Leiter ernennen/entziehen (speichert + sagt es allen im Raum).
export async function setStudyLeaders(leaderIds) {
  if (!state.roomId || !state.meta) return false
  const ids = [...new Set(leaderIds)].filter(id => id !== state.meta.leaderId)
  const { error } = await supabase.from('call_rooms').update({ leader_ids: ids }).eq('id', state.roomId)
  if (error) return false
  emit({ meta: { ...state.meta, leaderIds: ids } })
  sendStudyData('study-leaders', { leaderIds: ids })
  return true
}
