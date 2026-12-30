// The snow drift along the bottom edge: one height per snow-pixel column, in snow pixels.
export const MAX_DRIFT = 12
const SLIDE_STEPS = 8 // how far a grain may slide downhill before it settles
const SNOW = '#f4f4f4'
const SHADE = '#94b0c2'

export type Field = { width: number; height: number; heights: Float32Array }

export function heightAt(heights: Float32Array, x: number): number {
  return heights[Math.floor(x)] ?? 0
}

// a thin, slightly wavy layer, so there is something to roll right away
export function initialDrift(width: number): Float32Array {
  return Float32Array.from({ length: width }, (_, x) => 3 + Math.sin(x / 9) + Math.sin(x / 4) * 0.5)
}

export function resizeDrift(heights: Float32Array, width: number): Float32Array {
  const next = initialDrift(width)
  next.set(heights.subarray(0, width))
  return next
}

function lowerNeighbor(heights: Float32Array, col: number): number {
  const left = col > 0 ? col - 1 : -1
  const right = col < heights.length - 1 ? col + 1 : -1
  if (left < 0 || right < 0) return Math.max(left, right)
  const leftHeight = heights[left] ?? 0
  const rightHeight = heights[right] ?? 0
  if (leftHeight === rightHeight) return Math.random() < 0.5 ? left : right
  return leftHeight < rightHeight ? left : right
}

// grains slide downhill like sand, so the drift gets soft slopes instead of spikes
export function addSnow(heights: Float32Array, x: number, amount: number) {
  let col = Math.min(heights.length - 1, Math.max(0, Math.floor(x)))
  for (let i = 0; i < SLIDE_STEPS; i++) {
    const next = lowerNeighbor(heights, col)
    if (next < 0 || (heights[col] ?? 0) - (heights[next] ?? 0) < 1) break
    col = next
  }
  heights[col] = Math.min(MAX_DRIFT, (heights[col] ?? 0) + amount)
}

// removes up to `depth` from every column in [from, to] and returns how much snow it got
export function takeSnow(heights: Float32Array, from: number, to: number, depth: number): number {
  let taken = 0
  const end = Math.min(heights.length - 1, Math.floor(to))
  for (let col = Math.max(0, Math.floor(from)); col <= end; col++) {
    const part = Math.min(depth, heights[col] ?? 0)
    heights[col] = (heights[col] ?? 0) - part
    taken += part
  }
  return taken
}

export function createDither(): CanvasPattern | null {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 4
  const ctx = tile.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = SHADE
  ctx.fillRect(0, 0, 1, 1)
  ctx.fillRect(2, 2, 1, 1)
  return ctx.createPattern(tile, 'repeat')
}

// solid snow on top and a dithered shade deeper down, for the 8-bit look
export function drawDrift(ctx: CanvasRenderingContext2D, field: Field, dither: CanvasPattern | null) {
  for (let x = 0; x < field.width; x++) {
    const depth = Math.floor(field.heights[x] ?? 0)
    if (depth <= 0) continue
    const top = field.height - depth
    ctx.fillStyle = SNOW
    ctx.fillRect(x, top, 1, depth)
    if (!dither || depth <= 2) continue
    ctx.fillStyle = dither
    ctx.fillRect(x, top + 2, 1, depth - 2)
  }
}
