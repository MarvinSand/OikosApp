import { useRef } from 'react'

// Ziehgriff am oberen Rand eines unteren Fensters. Meldet die Höhe als Anteil (0.12–0.92)
// der Höhe des Eltern-Containers (nächster Vorfahre mit data-resize-parent).
export default function ResizeHandle({ onHeight, min = 0.12, max = 0.92 }) {
  const ref = useRef(null)
  function start(e) {
    const parent = ref.current?.closest('[data-resize-parent]')
    if (!parent) return
    e.preventDefault()
    const rect = parent.getBoundingClientRect()
    const move = ev => {
      const y = ev.touches ? ev.touches[0].clientY : ev.clientY
      onHeight(Math.min(max, Math.max(min, (rect.bottom - y) / rect.height)))
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  return (
    <div ref={ref} onPointerDown={start} role="separator" aria-orientation="horizontal"
      style={{ flexShrink: 0, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'row-resize', touchAction: 'none', zIndex: 5 }}>
      <div style={{ width: 40, height: 5, borderRadius: 3, background: 'var(--color-border, #8884)' }} />
    </div>
  )
}
