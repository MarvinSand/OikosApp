import { publicOrigin } from './platform'

// Teilbarer Link zu einem Bibelstudium (Universal/App Link, öffnet sonst die Web-App).
export const studyUrl = id => `${publicOrigin()}/study/${id}`

export async function shareStudy(room, text) {
  const url = studyUrl(room.id)
  if (navigator.share) {
    try { await navigator.share({ title: room.name, text, url }); return 'shared' } catch { return 'cancelled' }
  }
  try { await navigator.clipboard.writeText(url); return 'copied' } catch { return 'failed' }
}
