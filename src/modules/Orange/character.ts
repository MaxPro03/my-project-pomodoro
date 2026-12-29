import { dot, line, type Ctx, type Point } from './pixel'
import type { Palette } from './sprites'

export type OrangePose = 'stand' | 'run' | 'computer' | 'read' | 'sit' | 'cheer' | 'lie'
export type OrangeExpression = 'open' | 'sleep' | 'happy'
type Eyes = 'open' | 'dots' | 'closed' | 'happy'
type Mouth = 'smile' | 'open'

// sprite is 22 px wide: body cols 1..20, arms may reach 0 and 21
export const HEIGHT = 25 // stem rows 0..1, body rows 2..21, legs down to row 24

// deterministic noise so the peel dimples never move
const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

// round body generated from a circle: outline, a highlight top left, a shadow crescent bottom right
function bodyPixels() {
  const isInside = (x: number, y: number) => (x + 0.5 - 11) ** 2 + (y + 0.5 - 12) ** 2 <= 9.6 ** 2
  const pixels: [x: number, y: number, key: string][] = []
  for (let y = 2; y <= 21; y++) {
    for (let x = 1; x <= 20; x++) {
      if (!isInside(x, y)) continue
      const isEdge = !isInside(x + 1, y) || !isInside(x - 1, y) || !isInside(x, y + 1) || !isInside(x, y - 1)
      const isLit = (x + 0.5 - 7.5) ** 2 + (y + 0.5 - 7.5) ** 2 <= 2.3 ** 2
      const isShaded = (x + 0.5 - 9.5) ** 2 + (y + 0.5 - 10) ** 2 > 8.3 ** 2
      const isFace = x >= 4 && x <= 17 && y >= 9 && y <= 16
      const isDimple = !isFace && hash(x, y) < 0.05
      const key = isEdge ? 'k' : isLit ? 'w' : isShaded || isDimple ? 'd' : 'o'
      pixels.push([x, y, key])
    }
  }
  const top: [number, number, string][] = [[11, 0, 'b'], [11, 1, 'b'], [11, 2, 'b'], [12, 0, 'L'], [13, 0, 'L'], [14, 0, 'L'], [12, 1, 'L'], [13, 1, 'L']]
  return [...pixels, ...top]
}
const BODY = bodyPixels()

const SHOULDERS: [Point, Point] = [[2, 14], [19, 14]]
const HIPS: [Point, Point] = [[8, 20], [13, 20]]
// the face is symmetric around x = 10.5: col c mirrors col 21 - c
const EYES: Record<Eyes, Point[]> = {
  open: [[7, 10], [8, 10], [7, 11], [8, 11], [7, 12], [8, 12], [13, 10], [14, 10], [13, 11], [14, 11], [13, 12], [14, 12]],
  dots: [[7, 11], [8, 11], [7, 12], [8, 12], [13, 11], [14, 11], [13, 12], [14, 12]], // looking down
  closed: [[6, 12], [7, 12], [8, 12], [13, 12], [14, 12], [15, 12]],
  happy: [[6, 12], [7, 11], [8, 11], [9, 12], [12, 12], [13, 11], [14, 11], [15, 12]],
}
const SPARKLES: Point[] = [[7, 10], [13, 10]]
const MOUTHS: Record<Mouth, Point[]> = {
  smile: [[9, 14], [10, 15], [11, 15], [12, 14]],
  open: [[9, 14], [10, 14], [11, 14], [12, 14], [10, 15], [11, 15]],
}
const CHEEKS: Point[] = [[5, 14], [6, 14], [15, 14], [16, 14]]
// expressions that override whatever the pose wants the eyes to do
const EXPRESSION_EYES: Record<OrangeExpression, Eyes | undefined> = { open: undefined, sleep: 'closed', happy: 'happy' }

/** one frame of the orange; every point except `at` is in sprite pixels relative to `at` */
export interface Rig {
  at: Point // top left of the sprite on the canvas
  hands: [Point, Point]
  feet: [Point, Point]
  toes: [number, number] // which way each shoe points: -1 left, 1 right
  eyes?: Eyes
  look?: Point // shifts open eyes, e.g. along a line of text
  // held items, drawn over the body and under the arms; `to` maps sprite pixels to the canvas
  props?: (ctx: Ctx, to: (p: Point) => Point) => void
}

export interface Mood {
  expression: OrangeExpression
  isBlinking: boolean
}

function drawFace(paint: (p: Point, key: string) => void, rig: Rig, mood: Mood) {
  const eyes = mood.isBlinking ? 'closed' : (EXPRESSION_EYES[mood.expression] ?? rig.eyes ?? 'open')
  const [lx, ly] = eyes === 'open' || eyes === 'dots' ? (rig.look ?? [0, 0]) : [0, 0]
  EYES[eyes].forEach(([x, y]) => paint([x + lx, y + ly], 'e'))
  if (eyes === 'open') SPARKLES.forEach(([x, y]) => paint([x + lx, y + ly], 'h'))
  CHEEKS.forEach((p) => paint(p, 'c'))
  MOUTHS[mood.expression === 'happy' ? 'open' : 'smile'].forEach((p) => paint(p, 'm'))
}

export function drawOrange(ctx: Ctx, rig: Rig, palette: Palette, mood: Mood) {
  const [ax, ay] = rig.at
  const to = ([x, y]: Point): Point => [ax + x, ay + y]
  const color = (key: string) => palette[key] ?? 'transparent'
  const paint = (p: Point, key: string) => {
    if (palette[key]) dot(ctx, to(p), color(key))
  }

  rig.feet.forEach(([x, y], i) => {
    line(ctx, to(HIPS[i]!), to([x, y]), color('l'))
    paint([x, y], 'f')
    paint([x + rig.toes[i]!, y], 'f')
  })
  BODY.forEach(([x, y, key]) => paint([x, y], key))
  drawFace(paint, rig, mood)

  rig.props?.(ctx, to)
  rig.hands.forEach(([x, y], i) => {
    line(ctx, to(SHOULDERS[i]!), to([x, y]), color('l'))
    const out = i === 0 ? -1 : 1 // 2x2 glove grows away from the body
    for (const p of [[x, y], [x + out, y], [x, y + 1], [x + out, y + 1]] as Point[]) paint(p, 'g')
  })
}
