import { describe, expect, it } from 'vitest'
import { addSnow, MAX_DRIFT, takeSnow, type Field } from './drift'
import { addBall, canStartBall, findBall, MAX_BALLS, MAX_RADIUS, radiusOf, rollTo, type Snowball } from './snowballs'

function makeField(depth: number, width = 60): Field {
  return { width, height: 40, heights: new Float32Array(width).fill(depth) }
}

describe('drift', () => {
  it('lets a grain slide down to a lower neighbour', () => {
    const heights = Float32Array.from([0, 5, 3])
    addSnow(heights, 1, 1)
    expect([...heights]).toEqual([1, 5, 3])
  })

  it('never grows past the cap', () => {
    const heights = new Float32Array(3).fill(MAX_DRIFT)
    addSnow(heights, 1, 2)
    expect(heights[1]).toBe(MAX_DRIFT)
  })

  it('takes no more snow than there is', () => {
    const heights = Float32Array.from([0.5, 3])
    expect(takeSnow(heights, 0, 1, 1)).toBe(1.5)
    expect([...heights]).toEqual([0, 2])
  })
})

describe('snowballs', () => {
  it('starts only on snow deep enough', () => {
    expect(canStartBall(makeField(3), { x: 10, y: 38 })).toBe(true)
    expect(canStartBall(makeField(1), { x: 10, y: 39.5 })).toBe(false)
    expect(canStartBall(makeField(3), { x: 10, y: 10 })).toBe(false)
  })

  it('grows while rolling and leaves a track', () => {
    const field = makeField(3)
    const ball = addBall([], field, 10)
    const startRadius = radiusOf(ball)
    rollTo(ball, field, 30)
    expect(radiusOf(ball)).toBeGreaterThan(startRadius)
    expect(field.heights[20]).toBe(2)
  })

  it('does not dig while wiggling inside one column', () => {
    const field = makeField(3)
    const ball = addBall([], field, 20.2)
    const volume = ball.volume
    rollTo(ball, field, 20.8)
    rollTo(ball, field, 20.3)
    expect(ball.volume).toBe(volume)
  })

  it('stops growing at the maximum size', () => {
    const field = makeField(MAX_DRIFT, 400)
    const ball = addBall([], field, 10)
    rollTo(ball, field, 390)
    expect(radiusOf(ball)).toBe(MAX_RADIUS)
  })

  it('keeps at most MAX_BALLS and finds the one under the pointer', () => {
    const field = makeField(3)
    const balls: Snowball[] = []
    for (let i = 0; i < MAX_BALLS + 1; i++) addBall(balls, field, 5 + i * 8)
    expect(balls).toHaveLength(MAX_BALLS)
    const last = balls[balls.length - 1]
    expect(findBall(balls, field, { x: last?.x ?? 0, y: 35 })).toBe(last)
    expect(findBall(balls, field, { x: 2, y: 5 })).toBeNull()
  })
})
