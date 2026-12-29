# Orange

The mascot.

- `Orange2D` — 2D pixel-art orange (22x25 px, about half the scene height) on a 64x48 canvas, redrawn at 12 fps; every pose has its own animated scene: stand/cheer in a room, run on a scrolling park track, computer at a desk at night (types, stops to think), read in an armchair (eyes follow the lines, pages turn), sit with tea on a bench, lie asleep in bed under a breathing blanket; props `palette`, `pose` (stand | run | computer | read | sit | cheer | lie), `expression` (open | sleep | happy), `pace` (animation speed multiplier). Drawing lives in `pixel.ts`, `character.ts`, `scenes.ts`, `poses.ts`
- `OrangeBasket` — crates of 4 oranges with the landing animation
- `ORANGE`, `PALETTES`, `paletteForProgress` — 14x14 pixel sprite and its palettes (unripe → ripe, ghost)
