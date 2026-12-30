<template>
  <canvas v-if="!isStill" ref="canvas" class="pixel-snow" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

type Flake = { x: number; y: number; speed: number; size: number; phase: number; color: string }

const props = withDefaults(
  defineProps<{
    px?: number // CSS pixels per snow pixel, same grid as the 4px sprites
    density?: number // flakes per 1000 snow pixels
    maxFlakes?: number
  }>(),
  { px: 4, density: 1.2, maxFlakes: 140 }
)

const FRAME_MS = 1000 / 12 // same choppy 12 fps as the orange, and cheap: ~140 fillRects per frame
const COLORS = ['#f4f4f4', '#f4f4f4', '#94b0c2'] // sweetie-16 white and pale blue

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
// decorative motion only, so with reduced motion there is no snow at all
const isStill = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

let ctx: CanvasRenderingContext2D | null = null
let flakes: Flake[] = []
let width = 0
let height = 0
let raf = 0
let lastTick = -1

function spawn(y: number): Flake {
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

function resize() {
  if (!canvas.value) return
  width = Math.ceil(window.innerWidth / props.px)
  height = Math.ceil(window.innerHeight / props.px)
  canvas.value.width = width
  canvas.value.height = height
  const count = Math.min(props.maxFlakes, Math.round((width * height * props.density) / 1000))
  flakes = Array.from({ length: count }, (_, i) => flakes[i] ?? spawn(Math.random() * height))
}

function step(tick: number) {
  if (!ctx) return
  ctx.clearRect(0, 0, width, height)
  for (const flake of flakes) {
    flake.y += flake.speed
    if (flake.y > height) Object.assign(flake, spawn(-flake.size))
    // a slow sideways sway, snapped to whole pixels so flakes stay crisp
    const x = Math.round(flake.x + Math.sin(tick / 10 + flake.phase) * 1.5) % width
    ctx.fillStyle = flake.color
    ctx.fillRect(x, Math.round(flake.y), flake.size, flake.size)
  }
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
  ctx = canvas.value?.getContext('2d') ?? null
  resize()
  window.addEventListener('resize', resize)
  raf = requestAnimationFrame(loop)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  window.removeEventListener('resize', resize)
})
</script>

<style scoped>
.pixel-snow {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: -1; /* above the page background, behind the screen content */
  pointer-events: none;
  image-rendering: pixelated;
}
</style>
