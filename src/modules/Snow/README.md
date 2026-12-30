# Snow

Seasonal decoration and a small toy: pixel snow falls over the page, piles up into a drift along the bottom
edge, and the drift can be rolled into snowballs with the mouse or a finger.

- `SnowLayer` — two fixed canvases on a 4px grid, redrawn at 12 fps: falling flakes behind the screen content,
  the drift and snowballs in front of it. Props `px` (CSS pixels per snow pixel), `density` (flakes per 1000 snow
  pixels), `maxFlakes`. Renders nothing with `prefers-reduced-motion`.

How it works:

- `snowfall.ts` — flakes; a flake that reaches the drift adds to it.
- `drift.ts` — one height per column, capped at `MAX_DRIFT`; grains slide downhill like sand.
- `snowballs.ts` — pressing the drift starts a ball, dragging rolls it and takes the snow under its path, so it
  grows (up to `MAX_RADIUS`) and leaves a track. A released ball stays put and can be grabbed again; at most
  `MAX_BALLS`, the oldest disappears.
- `composables/useSnowballInput.ts` — the canvases ignore the pointer; window listeners take over only presses on
  the snow (blocking scroll and the click under a finished roll), so the rest of the page stays clickable.

Dependencies: none. Endpoints: none. `localStorage` keys: none — the drift starts over on every load.
