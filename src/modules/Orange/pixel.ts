// Tiny pixel painter for the 2D stage: everything is drawn on a low-res canvas and scaled up by css

export type Ctx = CanvasRenderingContext2D
export type Point = [x: number, y: number]

// canvas size in art pixels
export const W = 64
export const H = 48

// Sweetie 16, the palette the rest of the UI is built from, plus two wood tones
export const C = {
  ink: '#1a1c2c',
  plum: '#5d275d',
  red: '#b13e53',
  coral: '#ef7d57',
  yellow: '#ffcd75',
  lime: '#a7f070',
  green: '#38b764',
  teal: '#257179',
  navy: '#29366f',
  blue: '#3b5dc9',
  sky: '#41a6f6',
  cyan: '#73eff7',
  white: '#f4f4f4',
  mist: '#94b0c2',
  slate: '#566c86',
  dusk: '#333c57',
  night: '#262b44',
  wood: '#8a4a1c',
  bark: '#5a2e12',
} as const

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}

export const dot = (ctx: Ctx, [x, y]: Point, color: string) => rect(ctx, x, y, 1, 1, color)

// Bresenham, so limbs stay one crisp pixel wide at any angle
export function line(ctx: Ctx, from: Point, to: Point, color: string) {
  let [x, y] = from
  const [x1, y1] = to
  const dx = Math.abs(x1 - x)
  const dy = -Math.abs(y1 - y)
  const sx = x < x1 ? 1 : -1
  const sy = y < y1 ? 1 : -1
  let err = dx + dy
  for (;;) {
    dot(ctx, [x, y], color)
    if (x === x1 && y === y1) return
    const e2 = 2 * err
    if (e2 >= dy) {
      err += dy
      x += sx
    }
    if (e2 <= dx) {
      err += dx
      y += sy
    }
  }
}

// translucent fill, for light from lamps and screens
export function glow(ctx: Ctx, [x, y, w, h]: [number, number, number, number], color: string, alpha: number) {
  ctx.globalAlpha = alpha
  rect(ctx, x, y, w, h, color)
  ctx.globalAlpha = 1
}

// index of the current frame when n frames of `ms` each loop, for the choppy 8-bit look
export const beat = (t: number, ms: number, n: number) => Math.floor(t / ms) % n
