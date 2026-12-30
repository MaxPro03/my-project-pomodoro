import type { Field } from '../drift'
import { addBall, canStartBall, findBall, rollTo, type Point, type Snowball } from '../snowballs'

type Options = { px: number; field: Field; balls: Snowball[]; onChange: () => void }
type ScreenPoint = { clientX: number; clientY: number }

const DRAG_THRESHOLD = 4 // CSS px of movement that turns a press into a roll

// The snow canvas ignores the pointer so the page stays clickable; instead the window listens
// and takes over only presses that land on the drift or on a snowball.
export function useSnowballInput({ px, field, balls, onChange }: Options) {
  let active: Snowball | null = null
  let startX = 0
  let hasDragged = false
  let cursor = ''

  // the canvas is anchored to the bottom edge, so y is measured from there
  function toSnow(e: ScreenPoint): Point {
    return { x: e.clientX / px, y: field.height - (window.innerHeight - e.clientY) / px }
  }

  function hitsSnow(e: ScreenPoint): boolean {
    const point = toSnow(e)
    return findBall(balls, field, point) !== null || canStartBall(field, point)
  }

  function setCursor(next: string) {
    if (next === cursor) return
    cursor = next
    document.documentElement.style.cursor = next
  }

  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0) return
    const point = toSnow(e)
    active = findBall(balls, field, point) ?? (canStartBall(field, point) ? addBall(balls, field, point.x) : null)
    if (!active) return
    e.preventDefault() // no text selection or focus change while rolling
    startX = e.clientX
    hasDragged = false
    setCursor('grabbing')
    onChange()
  }

  function onPointerMove(e: PointerEvent) {
    if (!active) return setCursor(hitsSnow(e) ? 'grab' : '')
    rollTo(active, field, toSnow(e).x)
    hasDragged ||= Math.abs(e.clientX - startX) > DRAG_THRESHOLD
    onChange()
  }

  function swallowClick(e: MouseEvent) {
    e.stopPropagation()
    e.preventDefault()
  }

  function onPointerUp() {
    if (!active) return
    active = null
    setCursor('')
    if (!hasDragged) return
    // a roll that ends over a button must not press it; the click, if any, comes before the timeout
    window.addEventListener('click', swallowClick, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', swallowClick, { capture: true }))
  }

  // touches on the snow roll a ball instead of scrolling the page
  function onTouchStart(e: TouchEvent) {
    const touch = e.touches[0]
    if (touch && hitsSnow(touch)) e.preventDefault()
  }

  function start() {
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    window.addEventListener('touchstart', onTouchStart, { passive: false })
  }

  function stop() {
    window.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
    window.removeEventListener('touchstart', onTouchStart)
    setCursor('')
  }

  return { start, stop }
}
