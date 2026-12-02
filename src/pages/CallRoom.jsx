import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Room, RoomEvent, Track, VideoPresets } from 'livekit-client'
import { Mic, MicOff, Video, VideoOff, PhoneOff, SwitchCamera, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useT } from '../i18n'

// Max. gleichzeitig dekodierte/abonnierte Videos (Rest: nur Audio + Namenskachel).
const MAX_VISIBLE_VIDEOS = 6

function initials(name = '') {
  return (name.trim().split(/\s+/).map(w => [...w][0]).slice(0, 2).join('') || '?').toUpperCase()
}

function Tile({ p, showVideo }) {
  const videoRef = useRef(null)
  const audioRef = useRef(null)
  const camPub = p.getTrackPublication(Track.Source.Camera)
  const micPub = p.getTrackPublication(Track.Source.Microphone)
  const camTrack = showVideo && camPub?.track && !camPub.isMuted ? camPub.track : null
  const micTrack = !p.isLocal && micPub?.track ? micPub.track : null

  useEffect(() => {
    const el = videoRef.current
    if (!el || !camTrack) return
    camTrack.attach(el)
    return () => { camTrack.detach(el) }
  }, [camTrack])
  useEffect(() => {
    const el = audioRef.current
    if (!el || !micTrack) return
    micTrack.attach(el)
    return () => { micTrack.detach(el) }
  }, [micTrack])

  const muted = !micPub || micPub.isMuted
  return (
    <div style={{
      position: 'relative', borderRadius: 16, overflow: 'hidden', background: '#1c2733', minHeight: 120,
      aspectRatio: '4 / 3', outline: p.isSpeaking ? '3px solid #6FA8DC' : 'none',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      {camTrack
        ? <video ref={videoRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: p.isLocal ? 'scaleX(-1)' : 'none' }} />
        : <div style={{ width: 64, height: 64, borderRadius: 32, background: '#3A5F8A', color: '#fff', fontWeight: 700, fontSize: 22, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{initials(p.name || p.identity)}</div>}
      {micTrack && <audio ref={audioRef} autoPlay />}
      <div style={{ position: 'absolute', left: 8, bottom: 8, right: 8, display: 'flex', alignItems: 'center', gap: 6, color: '#fff', fontSize: 12, textShadow: '0 1px 3px rgba(0,0,0,.7)' }}>
        {muted && <MicOff size={14} />}
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name || p.identity}{p.isLocal ? ' (Du)' : ''}</span>
      </div>
    </div>
  )
}

export default function CallRoom() {
  const { roomId } = useParams()
  const navigate = useNavigate()
  const { t } = useT()
  const roomRef = useRef(null)
  const [, setTick] = useState(0)
  const rerender = useCallback(() => setTick(n => n + 1), [])
  const [state, setState] = useState('connecting') // connecting | connected | error
  const [error, setError] = useState('')
  const [roomName, setRoomName] = useState('')
  const [mic, setMic] = useState(true)
  const [cam, setCam] = useState(false)
  const [showList, setShowList] = useState(false)

  useEffect(() => {
    let cancelled = false
    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
      videoCaptureDefaults: { resolution: VideoPresets.h360.resolution, facingMode: 'user' },
      publishDefaults: { simulcast: true, videoSimulcastLayers: [VideoPresets.h180, VideoPresets.h360] },
    })
    roomRef.current = room
    const events = [
      RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.TrackSubscribed,
      RoomEvent.TrackUnsubscribed, RoomEvent.TrackMuted, RoomEvent.TrackUnmuted,
      RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished, RoomEvent.ActiveSpeakersChanged,
      RoomEvent.TrackPublished, RoomEvent.TrackUnpublished,
    ]
    events.forEach(e => room.on(e, rerender))
    room.on(RoomEvent.Disconnected, () => { if (!cancelled) navigate(-1) })

    ;(async () => {
      try {
        const { data, error: err } = await supabase.functions.invoke('livekit-token', { body: { roomId } })
        if (err || !data?.token) throw new Error(data?.error || err?.message || 'token')
        if (cancelled) return
        setRoomName(data.roomName || '')
        await room.connect(data.url, data.token)
        if (cancelled) { room.disconnect(); return }
        await room.localParticipant.setMicrophoneEnabled(true).catch(() => setMic(false))
        if (data.kind !== 'audio') {
          await room.localParticipant.setCameraEnabled(true).then(() => setCam(true)).catch(() => {})
        }
        setState('connected')
        rerender()
      } catch (e) {
        if (!cancelled) { setError(String(e.message || e)); setState('error') }
      }
    })()

    return () => {
      cancelled = true
      room.removeAllListeners()
      room.disconnect()
    }
  }, [roomId, navigate, rerender])

  const room = roomRef.current
  const participants = room && state === 'connected' ? [room.localParticipant, ...room.remoteParticipants.values()] : []

  // Sprecher + Teilnehmer mit Kamera zuerst; nur die ersten N zeigen/abonnieren Video.
  const ordered = useMemo(() => {
    const score = p => (p.isSpeaking ? 4 : 0) + (p.isCameraEnabled ? 2 : 0) + (p.isLocal ? 1 : 0)
    return [...participants].sort((a, b) => score(b) - score(a) || (b.lastSpokeAt || 0) - (a.lastSpokeAt || 0))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [participants.map(p => `${p.identity}:${p.isSpeaking}:${p.isCameraEnabled}`).join('|')])
  const videoIds = new Set(ordered.filter(p => p.isCameraEnabled).slice(0, MAX_VISIBLE_VIDEOS).map(p => p.identity))

  useEffect(() => {
    // Außerhalb des Limits Video abbestellen (spart Bandbreite/CPU), Audio bleibt.
    for (const p of room?.remoteParticipants?.values?.() || []) {
      const pub = p.getTrackPublication(Track.Source.Camera)
      if (pub) pub.setSubscribed(videoIds.has(p.identity))
    }
  })

  async function toggleMic() {
    const next = !mic
    await room?.localParticipant.setMicrophoneEnabled(next).catch(() => {})
    setMic(next)
  }
  async function toggleCam() {
    const next = !cam
    await room?.localParticipant.setCameraEnabled(next).then(() => setCam(next)).catch(() => setError(t('Kamera nicht verfügbar')))
  }
  async function flipCam() {
    const pub = room?.localParticipant.getTrackPublication(Track.Source.Camera)
    const cur = pub?.track?.mediaStreamTrack?.getSettings?.().facingMode
    await pub?.videoTrack?.restartTrack({ facingMode: cur === 'environment' ? 'user' : 'environment' }).catch(() => {})
  }

  const btn = (on, danger) => ({
    width: 52, height: 52, borderRadius: 26, border: 'none', cursor: 'pointer', color: '#fff',
    background: danger ? '#D64545' : on ? '#3A4A5C' : '#6B7785', display: 'flex', alignItems: 'center', justifyContent: 'center',
  })

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 60, background: '#0E151D', color: '#fff', display: 'flex', flexDirection: 'column',
      paddingTop: 'env(safe-area-inset-top)',
    }}>
      <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontFamily: 'Lora, serif', fontWeight: 600, fontSize: 16, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{roomName || t('Raum')}</span>
        <button onClick={() => setShowList(v => !v)} style={{ background: 'none', border: 'none', color: '#fff', display: 'flex', gap: 4, alignItems: 'center', cursor: 'pointer' }}>
          <Users size={18} /> {participants.length}
        </button>
      </div>

      {state === 'connecting' && <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{t('Verbinde …')}</div>}
      {state === 'error' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}>
          <div>{t('Verbindung fehlgeschlagen')}</div>
          <div style={{ fontSize: 12, opacity: .6 }}>{error}</div>
          <button onClick={() => navigate(-1)} style={{ padding: '10px 20px', borderRadius: 12, border: 'none', background: '#3A5F8A', color: '#fff', cursor: 'pointer' }}>{t('Zurück')}</button>
        </div>
      )}
      {state === 'connected' && (
        <>
          <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'grid', gap: 10, alignContent: 'start',
            gridTemplateColumns: ordered.length <= 1 ? '1fr' : 'repeat(2, minmax(0, 1fr))' }}>
            {ordered.map(p => <Tile key={p.identity} p={p} showVideo={videoIds.has(p.identity)} />)}
          </div>
          {showList && (
            <div style={{ position: 'absolute', top: 'calc(env(safe-area-inset-top) + 52px)', right: 12, background: '#1c2733', borderRadius: 12, padding: 12, minWidth: 180, maxHeight: '50%', overflowY: 'auto', boxShadow: '0 6px 24px rgba(0,0,0,.5)' }}>
              {participants.map(p => (
                <div key={p.identity} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', fontSize: 14 }}>
                  {p.isMicrophoneEnabled ? <Mic size={14} /> : <MicOff size={14} opacity={.6} />}
                  <span>{p.name || p.identity}{p.isLocal ? ' (Du)' : ''}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <div style={{ padding: '12px 16px calc(16px + env(safe-area-inset-bottom))', display: 'flex', justifyContent: 'center', gap: 14 }}>
        <button aria-label="Mikrofon" onClick={toggleMic} disabled={state !== 'connected'} style={btn(mic)}>{mic ? <Mic size={22} /> : <MicOff size={22} />}</button>
        <button aria-label="Kamera" onClick={toggleCam} disabled={state !== 'connected'} style={btn(cam)}>{cam ? <Video size={22} /> : <VideoOff size={22} />}</button>
        {cam && <button aria-label="Kamera wechseln" onClick={flipCam} style={btn(true)}><SwitchCamera size={22} /></button>}
        <button aria-label="Auflegen" onClick={() => navigate(-1)} style={btn(true, true)}><PhoneOff size={22} /></button>
      </div>
    </div>
  )
}
