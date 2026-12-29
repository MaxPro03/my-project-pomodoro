import { C, H, W, beat, dot, glow, line, rect, type Ctx, type Point } from './pixel'

export type SceneId = 'room' | 'park' | 'desk' | 'library' | 'bench' | 'bedroom'

interface Scene {
  back: (ctx: Ctx, t: number) => void
  front?: (ctx: Ctx, t: number) => void // drawn over the orange: a desk, chair arms, a blanket
}

export const FLOOR = 45 // first ground row under the shoes in the room and the park
export const DESK_TOP = 36
export const SEAT = 37 // top of the armchair cushion and the bench
export const MATTRESS = 35
export const BED_X = 12 // left edge of the orange lying in bed
export const BLANKET = 28 // top edge of the blanket, just under the orange's mouth

const STARS: Point[] = [[4, 4], [12, 9], [20, 3], [27, 12], [35, 5], [44, 8], [55, 15], [8, 17], [31, 18], [61, 3], [50, 11]]

// only draw inside the box, so things can slide past a window frame
function clipped(ctx: Ctx, [x, y, w, h]: [number, number, number, number], draw: () => void) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  draw()
  ctx.restore()
}

function cloud(ctx: Ctx, x: number, y: number) {
  rect(ctx, x + 2, y, 4, 1, C.white)
  rect(ctx, x, y + 1, 9, 2, C.white)
}

function stars(ctx: Ctx, t: number, [x0, y0, x1, y1]: [number, number, number, number]) {
  STARS.forEach(([x, y], i) => {
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) dot(ctx, [x, y], beat(t + i * 370, 500, 3) ? C.white : C.slate)
  })
}

// a dark window with a moon, used at night
function nightWindow(ctx: Ctx, t: number, x: number, y: number) {
  rect(ctx, x, y, 20, 16, C.slate)
  rect(ctx, x + 1, y + 1, 18, 14, C.ink)
  stars(ctx, t, [x + 1, y + 1, x + 18, y + 14])
  rect(ctx, x + 13, y + 3, 3, 3, C.yellow)
  rect(ctx, x + 9, y + 1, 1, 14, C.slate)
}

function room(ctx: Ctx, t: number) {
  rect(ctx, 0, 0, W, FLOOR, C.dusk)
  for (let x = 3; x < W; x += 8) rect(ctx, x, 0, 1, FLOOR - 2, C.night)
  rect(ctx, 0, FLOOR - 2, W, 2, C.ink)
  rect(ctx, 0, FLOOR, W, H - FLOOR, C.bark)
  for (let x = 0; x < W; x += 12) rect(ctx, x + (x % 24 ? 6 : 0), FLOOR + 1, 9, 1, C.wood)
  // window with a cloud drifting past
  rect(ctx, 3, 6, 15, 14, C.mist)
  rect(ctx, 4, 7, 13, 12, C.sky)
  clipped(ctx, [4, 7, 13, 12], () => cloud(ctx, (Math.floor(t / 250) % 26) - 9, 10))
  rect(ctx, 10, 7, 1, 12, C.mist)
  rect(ctx, 4, 12, 13, 1, C.mist)
  // a picture of an orange and a potted plant
  rect(ctx, 47, 6, 9, 8, C.wood)
  rect(ctx, 48, 7, 7, 6, C.yellow)
  rect(ctx, 50, 9, 3, 3, C.coral)
  rect(ctx, 53, 37, 7, 6, C.red)
  rect(ctx, 52, 36, 9, 1, C.coral)
  rect(ctx, 55, 28, 3, 8, C.green)
  rect(ctx, 53, 30, 2, 3, C.green)
  rect(ctx, 58, 29, 2, 3, C.green)
  dot(ctx, [56, 27 + beat(t, 900, 2)], C.lime)
}

function tree(ctx: Ctx, x: number) {
  rect(ctx, x + 4, 24, 2, FLOOR - 24, C.bark)
  rect(ctx, x, 14, 10, 11, C.green)
  rect(ctx, x + 1, 13, 8, 1, C.green)
  dot(ctx, [x + 2, 16], C.lime)
  dot(ctx, [x + 6, 19], C.lime)
}

// layers scroll at different speeds while the orange runs in place
function park(ctx: Ctx, t: number) {
  const scroll = (ms: number, period: number) => Math.floor(t / ms) % period
  rect(ctx, 0, 0, W, FLOOR, C.sky)
  rect(ctx, 0, 22, W, 6, C.cyan)
  rect(ctx, 52, 4, 6, 6, C.yellow)
  cloud(ctx, 60 - scroll(300, 80), 6)
  const hills = scroll(140, 32)
  for (let x = -32; x < W + 32; x += 32) {
    rect(ctx, x - hills, 28, 26, FLOOR - 28, C.teal)
    rect(ctx, x - hills + 4, 25, 18, 3, C.teal)
  }
  const trees = scroll(60, 28)
  for (let x = -28; x < W + 28; x += 28) tree(ctx, x - trees + 4)
  rect(ctx, 0, FLOOR, W, H - FLOOR, C.coral)
  rect(ctx, 0, H - 1, W, 1, C.green)
  const dashes = scroll(30, 8)
  for (let x = -8; x < W + 8; x += 8) rect(ctx, x - dashes, FLOOR + 1, 4, 1, C.white)
}

// late night coding: dark wall, moon in the window, a chair behind the orange
function deskBack(ctx: Ctx, t: number) {
  rect(ctx, 0, 0, W, DESK_TOP, C.navy)
  nightWindow(ctx, t, 43, 4)
  rect(ctx, 2, 12, 15, 1, C.wood)
  ;[C.red, C.yellow, C.teal, C.coral, C.blue].forEach((book, i) => rect(ctx, 3 + i * 3, 7 + (i % 2), 2, 5 - (i % 2), book))
  rect(ctx, 19, 12, 26, DESK_TOP - 12, C.dusk)
  rect(ctx, 20, 11, 24, 1, C.dusk)
}

function deskFront(ctx: Ctx, t: number) {
  rect(ctx, 0, DESK_TOP, W, 2, C.wood)
  rect(ctx, 0, DESK_TOP + 2, W, H - DESK_TOP - 2, C.bark)
  rect(ctx, 0, DESK_TOP + 2, W, 1, C.ink)
  rect(ctx, 48, 40, 11, 5, C.wood)
  dot(ctx, [53, 42], C.yellow)
  // desk lamp and its warm light
  rect(ctx, 3, DESK_TOP - 1, 6, 1, C.slate)
  line(ctx, [6, DESK_TOP - 2], [8, DESK_TOP - 10], C.mist)
  rect(ctx, 7, DESK_TOP - 13, 6, 3, C.coral)
  glow(ctx, [3, DESK_TOP - 10, 14, 9], C.yellow, 0.15)
  // mug with steam
  rect(ctx, 51, DESK_TOP - 4, 4, 4, C.red)
  dot(ctx, [55, DESK_TOP - 3], C.red)
  dot(ctx, [55, DESK_TOP - 2], C.red)
  for (let i = 0; i < 3; i++) {
    const y = DESK_TOP - 6 - ((Math.floor(t / 180) + i * 2) % 6)
    dot(ctx, [52 + ((y + i) % 2) + i, y], C.mist)
  }
}

function bookshelf(ctx: Ctx) {
  const colors = [C.red, C.teal, C.yellow, C.blue, C.green, C.coral, C.mist]
  rect(ctx, 0, 5, 10, 40, C.bark)
  for (let shelf = 0; shelf < 4; shelf++) {
    const y = 13 + shelf * 8
    rect(ctx, 0, y, 10, 1, C.wood)
    for (let i = 0; i < 4; i++) {
      const isShort = (i + shelf) % 3 === 0
      rect(ctx, 1 + i * 2, y - 6 + Number(isShort), 2, 6 - Number(isShort), colors[(i + shelf * 2) % colors.length]!)
    }
  }
}

// cozy reading corner: bookshelf, floor lamp, a big armchair
function libraryBack(ctx: Ctx) {
  rect(ctx, 0, 0, W, FLOOR, C.plum)
  rect(ctx, 0, FLOOR, W, H - FLOOR, C.bark)
  rect(ctx, 12, FLOOR, 40, 2, C.red)
  for (let x = 14; x < 52; x += 4) dot(ctx, [x, FLOOR], C.coral)
  bookshelf(ctx)
  line(ctx, [58, 12], [58, 44], C.slate)
  rect(ctx, 55, 44, 7, 1, C.slate)
  rect(ctx, 54, 8, 9, 4, C.yellow)
  for (let y = 12; y < FLOOR; y++) glow(ctx, [58 - Math.floor((y - 12) / 2), y, y - 12 + 1, 1], C.yellow, 0.08)
  rect(ctx, 16, 8, 32, 1, C.red)
  rect(ctx, 15, 9, 34, SEAT - 9, C.red)
  rect(ctx, 15, SEAT, 34, 2, C.coral)
  rect(ctx, 14, SEAT + 2, 36, 4, C.red)
  rect(ctx, 15, SEAT + 6, 2, 2, C.bark)
  rect(ctx, 47, SEAT + 6, 2, 2, C.bark)
}

function libraryFront(ctx: Ctx) {
  for (const x of [10, 49]) {
    rect(ctx, x, 27, 5, SEAT + 6 - 27, C.red)
    rect(ctx, x, 26, 5, 1, C.coral)
  }
}

// park bench on a sunny afternoon, a leaf falls now and then
function bench(ctx: Ctx, t: number) {
  rect(ctx, 0, 0, W, 28, C.sky)
  cloud(ctx, (Math.floor(t / 400) % 90) - 15, 5)
  rect(ctx, 0, 28, W, 8, C.teal)
  rect(ctx, 0, 36, W, H - 36, C.green)
  rect(ctx, 0, FLOOR, W, H - FLOOR, C.yellow)
  rect(ctx, 57, 10, 4, FLOOR - 10, C.bark)
  rect(ctx, 51, 1, 13, 10, C.green)
  dot(ctx, [53 + beat(t, 700, 2), 4], C.lime)
  dot(ctx, [60 - beat(t, 700, 2), 8], C.lime)
  const fall = t % 5000
  if (fall < 4000) dot(ctx, [54 - fall / 110 + beat(t, 400, 2), 11 + fall / 130], C.coral)
  for (const y of [20, 25]) rect(ctx, 10, y, 44, 2, C.wood)
  for (const x of [12, 50]) rect(ctx, x, 20, 2, SEAT - 20, C.bark)
  rect(ctx, 8, SEAT, 48, 2, C.wood)
  rect(ctx, 8, SEAT + 2, 48, 1, C.bark)
  for (const x of [10, 52]) rect(ctx, x, SEAT + 3, 2, H - SEAT - 3, C.ink)
}

// long break: asleep in bed at night
function bedroomBack(ctx: Ctx, t: number) {
  rect(ctx, 0, 0, W, FLOOR, C.night)
  for (let x = 3; x < W; x += 8) rect(ctx, x, 0, 1, FLOOR - 2, C.navy)
  rect(ctx, 0, FLOOR, W, H - FLOOR, C.bark)
  nightWindow(ctx, t, 38, 3)
  // headboard, pillow, mattress, frame, footboard
  rect(ctx, 5, 17, 6, 1, C.wood)
  rect(ctx, 6, 18, 4, FLOOR - 18, C.wood)
  rect(ctx, 57, 27, 4, FLOOR - 27, C.wood)
  rect(ctx, 10, MATTRESS, 47, 4, C.white)
  rect(ctx, 10, MATTRESS + 4, 47, 3, C.wood)
  rect(ctx, BED_X - 1, 17, 24, BLANKET - 17, C.mist)
  rect(ctx, BED_X, 16, 22, 1, C.mist)
}

// the blanket rises and falls with the breath
function bedroomFront(ctx: Ctx, t: number) {
  const breath = beat(t, 1300, 2)
  rect(ctx, 10, BLANKET - breath, 47, MATTRESS + 3 - BLANKET + breath, C.blue)
  rect(ctx, 10, BLANKET - breath, 47, 2, C.sky)
  for (let x = 14; x < 56; x += 6) dot(ctx, [x, BLANKET + 4], C.navy)
  for (let x = 17; x < 56; x += 6) dot(ctx, [x, BLANKET + 7], C.navy)
}

export const SCENES: Record<SceneId, Scene> = {
  room: { back: room },
  park: { back: park },
  desk: { back: deskBack, front: deskFront },
  library: { back: libraryBack, front: libraryFront },
  bench: { back: bench },
  bedroom: { back: bedroomBack, front: bedroomFront },
}
