<template>
  <template v-if="!isStill">
    <canvas ref="back" class="snow snow-back" aria-hidden="true" />
    <canvas ref="front" class="snow snow-front" aria-hidden="true" />
  </template>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { createDither, drawDrift, initialDrift, resizeDrift, type Field } from '../drift'
import { drawFlakes, fillFlakes, stepFlakes, type Flake } from '../snowfall'
import { drawBall, type Snowball } from '../snowballs'
import { useSnowballInput } from '../composables/useSnowballInput'

const props = withDefaults(
  defineProps<{
    px?: number // CSS pixels per snow pixel, same grid as the 4px sprites
    density?: number // flakes per 1000 snow pixels
    maxFlakes?: number
  }>(),
  { px: 4, density: 1.2, maxFlakes: 140 }
)

const FRAME_MS = 1000 / 12 // same choppy 12 fps as the orange

const back = useTemplateRef<HTMLCanvasElement>('back')
const front = useTemplateRef<HTMLCanvasElement>('front')
// decorative motion only, so with reduced motion there is no snow at all
const isStill = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

const field: Field = { width: 0, height: 0, heights: new Float32Array(0) }
const balls: Snowball[] = []
let flakes: Flake[] = []
let backCtx: CanvasRenderingContext2D | null = null
let frontCtx: CanvasRenderingContext2D | null = null
let dither: CanvasPattern | null = null
let isDirty = true // the drift layer is redrawn only when snow lands or a ball rolls
let raf = 0
let lastTick = -1

const input = useSnowballInput({ px: props.px, field, balls, onChange: () => (isDirty = true) })

// canvases are anchored to the bottom-left corner, so a fractional snow pixel is cut off at the top
function fitCanvas(canvas: HTMLCanvasElement | null) {
  if (!canvas) return
  canvas.width = field.width
  canvas.height = field.height
  canvas.style.width = `${field.width * props.px}px`
  canvas.style.height = `${field.height * props.px}px`
}

function resize() {
  field.width = Math.ceil(window.innerWidth / props.px)
  field.height = Math.ceil(window.innerHeight / props.px)
  const isFirst = field.heights.length === 0
  field.heights = isFirst ? initialDrift(field.width) : resizeDrift(field.heights, field.width)
  flakes = fillFlakes(flakes, field, { density: props.density, max: props.maxFlakes })
  fitCanvas(back.value)
  fitCanvas(front.value)
  isDirty = true
}

function drawFront() {
  if (!frontCtx) return
  frontCtx.clearRect(0, 0, field.width, field.height)
  drawDrift(frontCtx, field, dither)
  for (const ball of balls) drawBall(frontCtx, ball, field)
}

function step(tick: number) {
  if (!backCtx) return
  backCtx.clearRect(0, 0, field.width, field.height)
  isDirty = stepFlakes(flakes, field, tick) || isDirty
  drawFlakes(backCtx, flakes, field, tick)
  if (!isDirty) return
  drawFront()
  isDirty = false
}

function loop(time: number) {
  raf = requestAnimationFrame(loop) // rAF stops in hidden tabs, so a background timer costs nothing
  const tick = Math.floor(time / FRAME_MS)
  if (tick === lastTick) return
  lastTick = tick
  step(tick)
}

onMounted(() => {
  if (isStill) return
  backCtx = back.value?.getContext('2d') ?? null
  frontCtx = front.value?.getContext('2d') ?? null
  dither = createDither()
  resize()
  window.addEventListener('resize', resize)
  input.start()
  raf = requestAnimationFrame(loop)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  window.removeEventListener('resize', resize)
  input.stop()
})
</script>

<style scoped>
.snow {
  position: fixed;
  left: 0;
  bottom: 0;
  pointer-events: none; /* clicks pass through; useSnowballInput picks out the ones on the snow */
  image-rendering: pixelated;
}

/* falling flakes go behind the screen content, the drift and snowballs pile up in front of it */
.snow-back {
  z-index: -1;
}

.snow-front {
  z-index: 10;
}
</style>
