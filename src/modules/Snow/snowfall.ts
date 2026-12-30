import { addSnow, heightAt, type Field } from './drift'

export type Flake = { x: number; y: number; speed: number; size: number; phase: number; color: string }

const COLORS = ['#f4f4f4', '#f4f4f4', '#94b0c2'] // sweetie-16 white and pale blue
const SNOW_PER_FLAKE = 1 // drift height a landed 1px flake adds, before it slides downhill

export function spawnFlake(width: number, y: number): Flake {
  const size = Math.random() < 0.25 ? 2 : 1
  return {
    x: Math.random() * width,
    y,
    speed: size === 2 ? 0.9 + Math.random() * 0.4 : 0.4 + Math.random() * 0.4, // bigger flakes are "closer"
    size,
    phase: Math.random() * Math.PI * 2,
    color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? '#f4f4f4',
  }
}

// keeps existing flakes on resize and adds or drops the rest to match the screen area
export function fillFlakes(flakes: Flake[], field: Field, options: { density: number; max: number }): Flake[] {
  const count = Math.min(options.max, Math.round((field.width * field.height * options.density) / 1000))
  return Array.from({ length: count }, (_, i) => flakes[i] ?? spawnFlake(field.width, Math.random() * field.height))
}

// a slow sideways sway, snapped to whole pixels so flakes stay crisp
function flakeX(flake: Flake, field: Field, tick: number): number {
  const x = Math.round(flake.x + Math.sin(tick / 10 + flake.phase) * 1.5)
  return ((x % field.width) + field.width) % field.width
}

// moves the flakes one frame; a flake that reaches the drift lands on it. Returns whether the drift grew
export function stepFlakes(flakes: Flake[], field: Field, tick: number): boolean {
  let hasLanded = false
  for (const flake of flakes) {
    flake.y += flake.speed
    const x = flakeX(flake, field, tick)
    if (flake.y < field.height - heightAt(field.heights, x)) continue
    addSnow(field.heights, x, flake.size * SNOW_PER_FLAKE)
    Object.assign(flake, spawnFlake(field.width, -flake.size))
    hasLanded = true
  }
  return hasLanded
}

export function drawFlakes(ctx: CanvasRenderingContext2D, flakes: Flake[], field: Field, tick: number) {
  for (const flake of flakes) {
    ctx.fillStyle = flake.color
    ctx.fillRect(flakeX(flake, field, tick), Math.round(flake.y), flake.size, flake.size)
  }
}
