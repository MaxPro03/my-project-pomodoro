import { C, beat, dot, glow, rect, type Ctx, type Point } from './pixel'
import { BED_X, BLANKET, DESK_TOP, FLOOR, SEAT, type SceneId } from './scenes'
import { HEIGHT, type OrangePose, type Rig } from './character'

export interface Frame {
  scene: SceneId
  rig: Rig
}

const X = 21 // left edge of the 22 px sprite, centered on the 64 px canvas
const standing = (dy = 0): Point => [X, FLOOR - HEIGHT + dy] // shoes on the row above FLOOR
const seated = (): Point => [X, SEAT - 21] // bottom of the body on the cushion
const FRONT_TOES: [number, number] = [-1, 1]
const STAND_FEET: [Point, Point] = [[8, 24], [13, 24]]
const DANGLE_FEET = (swing: number): [Point, Point] => [[7 + swing, 25], [14 - swing, 25]]

function stand(t: number): Frame {
  const breath = beat(t, 800, 2) // body rises a pixel, legs stretch to stay on the floor
  return {
    scene: 'room',
    rig: { at: standing(-breath), hands: [[1, 17], [20, 17]], feet: [[8, 24 + breath], [13, 24 + breath]], toes: FRONT_TOES },
  }
}

// 4 frame run cycle in a 3/4 view facing right; dy lifts the body when the legs pass each other
const RUN: { dy: number; feet: [Point, Point]; hands: [Point, Point] }[] = [
  { dy: 0, feet: [[11, 24], [6, 22]], hands: [[0, 19], [21, 11]] },
  { dy: -1, feet: [[9, 25], [11, 23]], hands: [[1, 16], [20, 16]] },
  { dy: 0, feet: [[5, 22], [16, 24]], hands: [[0, 11], [21, 19]] },
  { dy: -1, feet: [[11, 23], [13, 25]], hands: [[1, 16], [20, 16]] },
]

function run(t: number): Frame {
  const { dy, feet, hands } = RUN[beat(t, 110, RUN.length)]!
  return { scene: 'park', rig: { at: standing(dy), hands, feet, toes: [1, 1], look: [1, 0] } }
}

// the back of the laptop lid hides the lower body; the screen lights up the face
function laptop(ctx: Ctx, t: number) {
  rect(ctx, X + 5, DESK_TOP - 3, 12, 3, C.mist)
  rect(ctx, X + 5, DESK_TOP - 3, 12, 1, C.slate)
  rect(ctx, X + 10, DESK_TOP - 2, 2, 1, '#f7901e')
  glow(ctx, [X + 3, DESK_TOP - 11, 16, 8], C.cyan, 0.06 + beat(t, 240, 2) * 0.04)
}

// types fast, every few seconds stops to think with a hand on the chin
function computer(t: number): Frame {
  const isThinking = t % 5000 > 4000
  const tap = beat(t, 100, 2)
  return {
    scene: 'desk',
    rig: {
      at: [X, DESK_TOP - 19],
      hands: isThinking ? [[4, 18], [14, 16]] : [[4, 17 + tap], [17, 18 - tap]],
      feet: STAND_FEET,
      toes: FRONT_TOES,
      eyes: isThinking ? 'open' : 'dots',
      look: isThinking ? [1, -1] : [0, 0],
      props: (ctx) => laptop(ctx, t),
    },
  }
}

const LINE_MS = 1400
const LINES_PER_PAGE = 4
const FLIP_MS = 600
const PAGE_MS = LINE_MS * LINES_PER_PAGE + FLIP_MS

// open book held under the chin; while a page turns, it arcs from the right half to the left
function book(ctx: Ctx, [x, y]: Point, flip: number) {
  rect(ctx, x, y, 16, 6, C.red)
  rect(ctx, x + 1, y, 14, 5, C.white)
  rect(ctx, x + 7, y, 2, 5, C.mist)
  for (const row of [1, 2, 3]) {
    for (const col of [2, 4, 5, 10, 11, 13]) dot(ctx, [x + col - (row % 2), y + row], C.mist)
  }
  const pages: [number, number, number, number][] = [
    [x + 9, y - 1, 5, 1],
    [x + 8, y - 5, 1, 5],
    [x + 2, y - 1, 5, 1],
  ]
  const page = pages[flip]
  if (page) rect(ctx, ...page, C.white)
}

// eyes run along each line, drop to the next one, then the page turns; legs swing over the seat
function read(t: number): Frame {
  const pageT = t % PAGE_MS
  const flip = pageT < LINE_MS * LINES_PER_PAGE ? -1 : Math.floor((pageT - LINE_MS * LINES_PER_PAGE) / (FLIP_MS / 3))
  const scan = Math.floor((pageT % LINE_MS) / (LINE_MS / 3)) - 1
  const isFlipping = flip >= 0
  return {
    scene: 'library',
    rig: {
      at: seated(),
      hands: isFlipping ? [[2, 17], [14, 12]] : [[2, 17], [19, 17]],
      feet: DANGLE_FEET(beat(t, 700, 2)),
      toes: FRONT_TOES,
      eyes: isFlipping ? 'open' : 'dots',
      look: isFlipping ? [0, 0] : [scan, 0],
      props: (ctx) => book(ctx, [X + 3, SEAT - 6], flip),
    },
  }
}

function teacup(ctx: Ctx, [x, y]: Point, t: number) {
  rect(ctx, x, y - 3, 3, 3, C.white)
  dot(ctx, [x + 3, y - 2], C.mist)
  for (let i = 0; i < 2; i++) {
    const rise = (Math.floor(t / 200) + i * 2) % 4
    dot(ctx, [x + i + (rise % 2), y - 4 - rise], C.mist)
  }
}

// short break: tea on a bench, a sip every few seconds
function sit(t: number): Frame {
  const cup: Point = t % 3500 > 2700 ? [15, 15] : [20, 19]
  return {
    scene: 'bench',
    rig: {
      at: seated(),
      hands: [[1, 20], cup],
      feet: DANGLE_FEET(beat(t, 600, 2)),
      toes: FRONT_TOES,
      props: (ctx, to) => teacup(ctx, to(cup), t),
    },
  }
}

// long break: tucked in bed, head on the pillow, arms under the blanket
function lie(): Frame {
  return {
    scene: 'bedroom',
    rig: { at: [BED_X, BLANKET - 16], hands: [[6, 18], [15, 18]], feet: STAND_FEET, toes: FRONT_TOES },
  }
}

const HOP = [0, -2, -4, -2]

function cheer(t: number): Frame {
  const isWaving = beat(t, 180, 2) === 1
  return {
    scene: 'room',
    rig: {
      at: standing(HOP[beat(t, 90, HOP.length)]),
      hands: isWaving ? [[1, 6], [20, 5]] : [[1, 5], [20, 6]],
      feet: STAND_FEET,
      toes: FRONT_TOES,
    },
  }
}

export const POSES: Record<OrangePose, (t: number) => Frame> = { stand, run, computer, read, sit, cheer, lie }
