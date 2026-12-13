---
name: change-art
description: Changes how the Four Eras site looks - the room and its objects, the cartridges, the arms, the night sky, the hologram Earth, the 1999 grid, windows and CRT, the gauge - without breaking its motion, frame rate or accessibility. Use for any request about art, models, textures, colours, lighting, generated images or visual polish.
---

# Changing the art

The owner directs the art; you propose and build. Take **one piece at a time** and show pictures,
not descriptions.

## Steps

1. **Read the rules for that era** in the spec: its "Palette", "Rendering" and "Avoid" sections, and
   its row in the register under "Hi-fi art pass". Their "Avoid" lists are the owner's decisions.
2. **Propose first.** Make two or three concept pictures of the piece in its scene, save them in
   `shots/concepts/` (Git-ignored), and stop until the owner picks one. A concept is a reference to
   build from, not a file for the site.
3. **Take the "before" pictures:** `npm run build && npm run look -- before`, and the "before"
   times: `npm run trace`. Keep its summary line.
4. **Build it** in the files the table below names, and no others.
5. **Compare:** `npm run build && npm run look -- after --against=before` writes
   `shots/after-vs-before.png`. Open it and look. Add `--at=520,560` for chosen moments and
   `--size=1366x650` for a laptop. Scroll the moments in between too: art moves here.
6. **Check:** `npm run verify`, then `npm run trace`. If slow frames went up, undo or simplify.
7. **Record it:** the piece's row in the spec's register, and a credit in
   `src/content/colophon.yaml` for anything from outside (see "Credits").
8. **Report and stop.** Show the comparison, the two traces and what you did not check. Commit only
   when the owner asks.

## Where each piece lives

Positions on the scroll are in "vh"; `npm run look -- x --at=<vh>` shows them.

| Piece                           | vh       | Change it in                                                          | How it is made                                                       |
| ------------------------------- | -------- | --------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Arms and the held star          | 0        | `src/scenes/prologue/` (`anime-skin.ts`, `arm-pose.ts`, `spark3d.ts`) | three.js, cel-shaded in code; the model is `src/assets/models/arms/` |
| Night sky, star map             | 40, 100  | `src/scenes/cosmos/sky.ts`, `glare.ts`                                | 2D canvas; stars' places come from the skills data                   |
| Solar system, planet            | 190–250  | `src/scenes/cosmos/system.ts`, `planet.ts`                            | 2D canvas                                                            |
| Hologram Earth                  | 280, 340 | `src/scenes/cosmos/hologram.ts`; windows in `act-2099/act-2099.css`   | 2D canvas, real coastlines                                           |
| Noon sun                        | 440      | `src/scenes/cosmos/noon.ts`                                           | 2D canvas                                                            |
| The room's objects              | 520–600  | `scripts/models/room.py`, then `npm run models:room`                  | Blender script → `room.bin`                                          |
| The room itself, the city       | 450–650  | `src/scenes/room/model.ts`, `build.ts`, `light.ts`                    | three.js, two flat tones and an ink line                             |
| CRT and boot                    | 690–750  | `src/scenes/t-boot/`                                                  | CSS                                                                  |
| Grid horizon                    | 780      | `src/scenes/act-1999/grid.ts`, `grid.css`                             | 2D canvas                                                            |
| Cartridge, bay, deck            | 780–1030 | `scripts/models/cartridges.py`, then `npm run models:cartridges`      | Blender renders → WebP                                               |
| 1999 windows, console, mail     | 820–1080 | `src/scenes/act-1999/act-1999.css`                                    | CSS                                                                  |
| Timeline gauge                  | all      | `src/styles/gauge.css`                                                | CSS                                                                  |
| The picture a shared link shows | –        | `npm run card`, then build again                                      | cut from the built site                                              |

Leave these alone; if a piece needs one changed, say which and why: `src/engine/` (the scroll),
`src/scenes/registry.ts` (the pacing), `src/content/` (the words), `src/lib/`, `worker/`, `tests/`.

## What each kind of art must keep to

**Blender models (the room).** Colours are materials named by hex code, with `|plain` for small
details that take no ink line. No textures, words, logos or crests. Each object stays within 6 cm of
the plan in `model.ts` (a test checks), or its marker would point at nothing. Now: 25,000 triangles,
224 KB. Run the script; never edit `room.bin` by hand.

**Pictures on cartridges.** The cartridge, bay and deck share one frame, 696 × 222 with a transparent
background, so a cartridge can move from bay to deck. Keep the frame, the angle and the light, or
change `rack.ts` with them. No lettering on them: the label and number are the page's own text.

**Generated pictures.**

- Best as concepts to model or draw from. Use one directly only where it is seen from one angle and
  nothing in it must move by itself, such as a backdrop.
- Nothing that imitates a named artist, film or game; no logos, real people or lettering.
- Save as WebP at the size it is shown, in `src/assets/art/<era>/`, ideally under 100 KB, and load it
  from CSS or an `import`, never from another site. Use a tool you already have to convert it: do not
  add a package.
- Text over it needs its contrast measured again at every rest point.

**Canvas and three.js.** Work out what you can once, and draw it from a cached tile; allocate nothing
per frame; never let a scene draw while it is off screen.

**CSS.** Move things with `transform`, show them with `opacity`. These have cost slow frames here
before: animated `filter`, `box-shadow`, `backdrop-filter` or text; fading a group of layers (slide it
instead); changing `z-index` while scrolling; anything that repaints the gauge, which is on screen
all the time.

## Credits

Anything from outside, a generated picture included, gets an entry in `src/content/colophon.yaml`:

```yaml
- kind: art
  name: Night sky backdrop, generated with <the model's name>
  use: Act I, behind the stars
  licence: <the terms it was made under, checked on the day>
  url: <a link to those terms>
```

When generated or Gemini-written work first ships, tell the owner that the colophon's `aiNote` names
only Claude Code, and offer a line to add (40 words at most in all).
