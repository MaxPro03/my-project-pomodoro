import { heightAt, takeSnow, type Field } from './drift'

export type Snowball = { x: number; volume: number; turn: number } // volume is the area in snow pixels²
export type Point = { x: number; y: number }

export const MAX_RADIUS = 7
export const MAX_BALLS = 5
const START_VOLUME = 5 // about a 1.3 px radius
const PICKUP_DEPTH = 1 // snow taken from each column the ball rolls onto
const GROWTH = 1.5 // a wider ball touches more snow, so it gathers more than one column's worth
const MIN_START_DEPTH = 2
const HIT_MARGIN = 2 // extra snow pixels around the target, for fingers
const SNOW = '#f4f4f4'
const SHADE = '#94b0c2'
const OUTLINE = '#566c86'

export function radiusOf(ball: Snowball): number {
  return Math.min(MAX_RADIUS, Math.max(1, Math.sqrt(ball.volume / Math.PI)))
}

function centerY(ball: Snowball, field: Field): number {
  return field.height - heightAt(field.heights, ball.x) - radiusOf(ball)
}

export function findBall(balls: Snowball[], field: Field, point: Point): Snowball | null {
  // the last ball is drawn on top, so it wins
  const hit = [...balls].reverse().find((ball) => {
    const reach = radiusOf(ball) + HIT_MARGIN
    return (point.x - ball.x) ** 2 + (point.y - centerY(ball, field)) ** 2 <= reach ** 2
  })
  return hit ?? null
}

export function canStartBall(field: Field, point: Point): boolean {
  const depth = heightAt(field.heights, point.x)
  return depth >= MIN_START_DEPTH && point.y >= field.height - depth - HIT_MARGIN
}

export function addBall(balls: Snowball[], field: Field, x: number): Snowball {
  takeSnow(field.heights, x - 1, x + 1, 1)
  const ball = { x, volume: START_VOLUME, turn: 0 }
  balls.push(ball)
  if (balls.length > MAX_BALLS) balls.shift() // the oldest one melts away
  return ball
}

// columns the ball moved onto, without the one it already stood on, so wiggling in place doesn't dig a hole
function newColumns(from: number, to: number): [number, number] | null {
  const fromCol = Math.floor(from)
  const toCol = Math.floor(to)
  if (fromCol === toCol) return null
  return toCol > fromCol ? [fromCol + 1, toCol] : [toCol, fromCol - 1]
}

// rolling picks up the snow under its path, so the ball grows and leaves a track behind
export function rollTo(ball: Snowball, field: Field, x: number) {
  const radius = radiusOf(ball)
  const next = Math.min(field.width - radius, Math.max(radius, x))
  const columns = newColumns(ball.x, next)
  if (columns && radius < MAX_RADIUS) ball.volume += takeSnow(field.heights, ...columns, PICKUP_DEPTH) * GROWTH
  ball.turn += (next - ball.x) / radius
  ball.x = next
}

function pixelColor(dx: number, dy: number, radius: number): string {
  if (dx * dx + dy * dy > (radius - 1) ** 2) return OUTLINE
  return dx + dy > radius * 0.6 ? SHADE : SNOW
}

export function drawBall(ctx: CanvasRenderingContext2D, ball: Snowball, field: Field) {
  const radius = radiusOf(ball)
  const cx = Math.round(ball.x)
  const cy = Math.round(centerY(ball, field))
  const span = Math.ceil(radius)
  for (let dy = -span; dy <= span; dy++) {
    for (let dx = -span; dx <= span; dx++) {
      if (dx * dx + dy * dy > radius * radius) continue
      ctx.fillStyle = pixelColor(dx, dy, radius)
      ctx.fillRect(cx + dx, cy + dy, 1, 1)
    }
  }
  // a speck turns with the distance rolled, so the ball visibly spins
  ctx.fillStyle = OUTLINE
  ctx.fillRect(cx + Math.round(Math.cos(ball.turn) * radius * 0.5), cy + Math.round(Math.sin(ball.turn) * radius * 0.5), 1, 1)
}
