# Four Eras

ccy's portfolio: one long desktop scroll that descends from 2999 through 2099 and the present to
1999, from a galaxy to one machine, with a mail window waiting at the end. The full design is in
[the spec](Four%20Eras%20Portfolio%20—%20Website%20Specification.md); the motion is drawn in the
[storyboard](https://www.figma.com/design/xIS9BkotXQYD09nHclLayh).

**Status: the restructured descent is built (R2 to R8), with a first draft of its art, and M7's
checks have begun.** Every act, transition and gauge skin is in place. The prologue and the room are
live 3D (three.js) and the star map and the hologram Earth are drawn on a canvas, with still art as
the fallback. Still open: the art's next round, the frame budget on integrated graphics (see the
spec, R8), M7's checks in Firefox, Safari, screen readers and on real phones (see the spec, M7), and
deploying (parked until the art is done).

## Pages

| Route                        | What it is                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------ |
| `/`                          | The static summary everyone sees until launch (M7); phones keep it after       |
| `/descent`                   | The descent, work in progress (noindex until it replaces `/` on desktop)       |
| `/resume`                    | One A4 page, ATS-friendly; prints black on white                               |
| `/projects/<slug>`           | A case study per featured project; linked and indexed once its body is written |
| `/Chong-Chi-Yang-Resume.pdf` | Printed from `/resume` by `npm run pdf`                                        |
| `/resume.json`               | The same resume in the [JSON Resume](https://jsonresume.org/schema) schema     |
| `/colophon`                  | How it was built, and every asset with its licence                             |
| `/licences.txt`              | The fonts' and three.js's licences in full, read from the installed packages   |
| `/sitemap.xml`               | The pages search engines may list; `/descent` joins at launch                  |
| `/404`                       | "Lost in time"                                                                 |

## Run it

Node 22.23 or newer.

```bash
npm install
npx playwright install chromium
npm run dev
```

Open <http://localhost:4321>. `npm run verify` runs everything CI runs: types and content
schemas, lint, formatting, unit tests, the build, checks on the built site, the resume PDF with its
checks (one page, embedded fonts, standard section order, under 300 KB), and last the browser tests,
which CI does not run yet.

`npm run test:e2e` runs the browser tests alone, on the built site (`npm run build && npm run pdf`
first): every rest point, the keyboard, deep links, the gauge, the console, the mail window and each
fallback. They use Chromium, and Firefox and WebKit too once those are installed
(`npx playwright install firefox webkit`).

Deploying to cccy.im needs your Cloudflare account: see [DEPLOY.md](DEPLOY.md). That file also
covers the private resume with your phone number (`npm run pdf:private`).

## Trying the descent

| Control                 | What it does                                                                                        |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| Scroll                  | Scrubs the descent, both ways                                                                       |
| Page Down / Space       | Next rest point (Shift+Space or Page Up: previous)                                                  |
| Home / End              | The prologue / the mail window                                                                      |
| Hold the light          | Time machine: each 1.5 s goes one era back; release sooner to cancel                                |
| 2–4 (in the prologue)   | Jump straight to 2099, Now or 1999; Esc cancels                                                     |
| Gauge links, `#works` … | Deep links: `#stars`, `#earth`, `#room`, `#works`, `#contact`, and a 1999 window: `#project-<slug>` |
| The 1999 console        | Type or press a chip (`help` lists commands); ↑/↓ history, Esc leaves it, Page Up/Down still page   |
| A window's ✕ or Skip    | On to the next rest point                                                                           |
| INFO / ARCH             | A 1999 window's tabs, where its project has an architecture; ←/→ switch them                        |
| `?at=100`               | Open the descent at any map vh, for reviewing a moment                                              |
| <code>`</code>          | Show or hide the scroll markers (remembered)                                                        |
| P (markers showing)     | Record frame times: press, scroll the descent, press again for the worst frame and any over 33 ms   |
| ▲ ▼ (the gauge)         | Previous or next rest point: drawn in 1999, shown in the other eras when the keyboard reaches them  |
| `?mode=stacked`         | Force the stacked version (what reduced motion and phones get)                                      |

## Measuring frames

```bash
npm run build
npm run trace
```

`npm run trace` scrolls the built descent down and back up in a headless browser on the
integrated graphics card, and lists every frame over 33 ms by scene. `-- --gpu=high` uses the fast
card, `-- --cpu=2` halves the processor and `-- --control` measures an empty page. The other options
are at the top of `scripts/trace-descent.ts`. It stands in for the reference laptop; it does not
replace it.

## Changing the art

```bash
npm run build && npm run look -- before                  # a picture at every rest point → shots/
npm run build && npm run look -- after --against=before  # …and the two sets side by side
npm run card                                             # the picture a shared link shows
```

[`AGENTS.md`](AGENTS.md) holds the rules every coding agent works by here, and
[`.agents/skills/change-art`](.agents/skills/change-art/SKILL.md) the steps for changing a piece of
art: where each piece lives, what it must keep to, and how to check it. Google Antigravity reads both
by itself when this folder is open in it.

## Where things live

- `src/scenes/registry.ts`: **the scroll map.** Scenes, beats, rest points and deep links in map
  vh. `SCROLL_PACE` sets how many screen heights of scrolling each map vh takes (2 for now):
  raise it to slow the whole descent, lower it to speed it up.
  Tune pacing here; the engine, gauge, keyboard paging and markers all read from it.
- `src/scenes/<scene>/`: one module per act and transition: `prologue/`, `act-2999/`, `act-2099/`, `act-now/`
  and `act-1999/` (the grid horizon, the windows' tabs, the console and its commands, the mail
  window and its modem), and `t-contraction/`, `t-noon/` and `t-boot/` between them. `cosmos/`
  and `room/` hold the 3D worlds the scenes share.
- `src/engine/`: the master timeline, keyboard and deep links, the gauge, the markers, the time
  machine, its particles and the stacked fallback.
- `src/content/`: the content records. `content.config.ts` holds their schemas and the spec's
  text limits; the build fails on a missing or over-long field.
- `src/lib/`: shared readers for the records, the resume builder and the draft rules.
- `src/pages/`: the static page, the descent, the case studies, the colophon, the resume and its JSON, the 404.
- `worker/`: the one Worker, for the 1999 mail window (`/api/contact`): Turnstile, validation, a
  rate limit and Email Routing. `contact.ts` holds the rules (unit-tested); DEPLOY.md, step 5,
  sets it up.
- `src/content/architecture.yaml`: how a project fits together (its stages, in order), for the ARCH
  tab of its 1999 window and the console's `arch` command.
- `src/engine/stage3d.ts`: the art pass's one shared 3D canvas. A scene claims it into its own
  slot while it is on screen; three.js loads only when a 3D scene is one scene away.
- `src/assets/models/`: the 3D models: the prologue's arms, cut from VRoid's CC0 base figure by
  `scripts/extract-arms.ts`, and the room's furniture and objects, our own (see below).
  `src/assets/art/` holds the pictures rendered from models. Every outside asset also gets a line
  in `colophon.yaml`, and, for a package whose licence must travel with it, a `notice` there (see
  `/licences.txt`).
- `src/content/colophon.yaml`: the colophon's text and the asset and licence register. Add a
  line here for every new font, library, sound or image; a test fails if a font is missing.
- `src/data/benchmark.csv`: the quantization results (one row per format, each with its source).
  The 1999 window's chart, the case study and the console's `stats quantization` read it; until
  it has rows they say the results are pending.
- `scripts/`: printing the resume PDF and checking it, building the coastline data, and the frame
  trace below.

## The Blender models

```bash
npm run models:room          # Act III's furniture and objects → src/assets/models/room/room.bin
npm run models:cartridges    # Act IV's cartridge, bay and deck → src/assets/art/1999/*.webp
```

Both are scripts for Blender (made with 5.3.1), in `scripts/models/`, so a model is
changed by editing its script and running it again. The results are committed: building the site
needs no Blender. `BLENDER_EXE` names Blender if it is not found, and `-- --blend=<file>` also
keeps the scene to open in it. `tests/unit/room-models.test.ts` checks that each object still
stands where the room's plan (`src/scenes/room/model.ts`) has it; the plan's plain shapes are what
shows if the models cannot load. `src/scenes/act-1999/rack.ts` holds the cartridges' motion, in
the pictures' own measurements.

## Updating content

Edit the YAML or Markdown in `src/content/` and run `npm run check`. Values still waiting for
you start with `[add …]` or `[confirm …]`. The dev server shows them underlined in orange;
production pages leave out anything still `[add …]`, drop the `[confirm …]` markers, and
publish a number only once its value and source are both confirmed. A case study (the Markdown
body of a featured project) is linked and indexed only once it has no `[add …]` left. To list what is left:

```bash
grep -rn "\[add\|\[confirm" src/content
```
