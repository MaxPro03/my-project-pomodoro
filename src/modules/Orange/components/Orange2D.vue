<template>
  <canvas ref="canvas" class="orange-2d" :width="W" :height="H" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import type { Palette } from '../sprites'
import { H, W, type Ctx } from '../pixel'
import { drawOrange, type OrangeExpression, type OrangePose } from '../character'
import { SCENES } from '../scenes'
import { POSES } from '../poses'

const props = withDefaults(
  defineProps<{
    palette: Palette // same palette keys as the pixel sprite, see ../sprites.ts
    pose?: OrangePose
    expression?: OrangeExpression
    pace?: number // animation speed multiplier, e.g. run faster as the timer runs out
  }>(),
  { pose: 'stand', expression: 'open', pace: 1 }
)

const FRAME_MS = 1000 / 12 // redraw at 12 fps for the choppy 8-bit look
const BLINK_MS = 160

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let ctx: Ctx | null = null
let raf = 0
let lastTime = 0
let lastTick = -1
let clock = 0 // animation time scaled by pace, so speeding up never makes the frames jump
let blinkUntil = 0
let nextBlink = 0
// with reduced motion the scene stays on its first frame, only blinks and pose changes redraw it
const isStill = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function draw(time: number) {
  if (!ctx) return
  const { scene, rig } = POSES[props.pose](clock)
  SCENES[scene].back(ctx, clock)
  drawOrange(ctx, rig, props.palette, { expression: props.expression, isBlinking: time < blinkUntil })
  SCENES[scene].front?.(ctx, clock)
}

function loop(time: number) {
  raf = requestAnimationFrame(loop)
  if (!isStill) clock += Math.min(time - (lastTime || time), 250) * props.pace
  lastTime = time
  if (time >= nextBlink) {
    nextBlink = time + 2500 + Math.random() * 3000
    blinkUntil = time + BLINK_MS
  }
  const tick = Math.floor(time / FRAME_MS)
  if (tick === lastTick) return
  lastTick = tick
  draw(time)
}

onMounted(() => {
  ctx = canvas.value?.getContext('2d') ?? null
  raf = requestAnimationFrame(loop)
})

watch(
  () => [props.palette, props.pose, props.expression],
  () => draw(lastTime)
)

onBeforeUnmount(() => cancelAnimationFrame(raf))
</script>

<style scoped>
.orange-2d {
  image-rendering: pixelated;
  box-shadow: 0 0 0 4px #1a1c2c;
}
</style>
