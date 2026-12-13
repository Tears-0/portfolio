# Four Eras Portfolio — Website Specification

Oct 24, 2026 · @cy

## Overview

**Version 3 (the restructure, decided 27 Nov 2026 and settled 6 Dec 2026): one long desktop scroll zooms in from a galaxy humanity has colonised in 2999, to one planet in 2099, to one room in Kuala Lumpur today, and into the PC on its desk, where 1999 and every project wait.** Version 2 (2099 → 1999 → 1888 → 1350, built through M6 and the start of the hi-fi art pass, commit `0081b2d`) and version 1 (a resume-first site with an era dial) are in this doc's history. The storyboard for this version is the "Storyboard v2" page of the Figma board.

The prologue stays as built: two cupped hands holding a star. Scrolling lets the star rise into the night sky, and from there every transition passes through a single point of light: Sol, the noon sun, a CRT's power-on dot. The transitions between eras are still the centrepiece.

| Area | Decision | Why |
| --- | --- | --- |
| Purpose | Showcase motion design and front-end craft first; resume second | The site itself is the strongest portfolio piece |
| Structure | One continuous page in four acts joined by three scroll-scrubbed transitions | The descent reads as one story |
| Order | 2999 → 2099 → Now → 1999 (scrolling down zooms in and travels back in time) | From the widest view down to the one machine where the work lives |
| Content per act | 2999 skills · 2099 what comes next (a Full Stack Developer at BizPal by Simplify now, a PhD at Monash University Malaysia from 2028) · Now identity, education and everything personal · 1999 every project and contact | Each era carries the content it suits best |
| Rendering | Realistic for the futuristic eras (the prologue's star, the star map, the hologram Earth, the sun); toon-shaded 3D for the room and the city outside it, like the prologue's arms; lo-fi CRT for 1999 | Settled 6 Dec 2026 |
| Continuity | A timeline gauge on the right edge that changes form in every era | One thread tying the four worlds together |
| Devices | Desktop and laptop only; phones get a short static page with the essentials and the resume | Long pinned scroll scenes do not work well on phones |
| Planning | Storyboard and a grey-box scroll prototype before any art or code polish | Motion has to be designed in time, not in static screens |
| Stack | Astro, TypeScript, GSAP with ScrollTrigger, CSS, three.js in one shared canvas where it earns its cost | Proven tools for scroll storytelling |
| Hosting | Cloudflare Workers static assets on cccy.im | Unchanged from v1 |
| Music | Still parked | Visuals first |

## Goals, audience and success criteria

**The site has to make a visitor scroll to the end, and give a recruiter a way out to the resume at any point.**

### Goals

1. **Show craft.** Choreographed, scroll-scrubbed motion at 60 fps proves front-end and creative-coding skill better than any bullet point.
2. **Be memorable.** "The portfolio that travels back in time" is the line people should repeat.
3. **Still get interviews.** A resume link is reachable from every act through the timeline gauge, and the resume also waits on the desk in the room (Act III) and under the contact window at the end.
4. **Stay maintainable.** Content still lives in data files; the animation code reads from them.

### Audience

| Reader | What they want | Design consequence |
| --- | --- | --- |
| Creative and front-end teams, studios | Motion quality, polish, originality | The transitions get most of the effort |
| Technical interviewers (AI and data roles) | Real projects and how you think | Projects in Act IV (1999) stay substantive, not just decorative; the time machine and the star cards reach them early |
| Recruiters in a hurry | Name, role, resume | A "Skip to resume" control on the gauge in every act; `/resume` as a plain page |

### Success criteria

- [ ] The full descent plays smoothly at 60 fps on a mid-range laptop (for example integrated graphics, 1080p).
- [ ] Every act's content can be read when scrolling stops; no text is only visible mid-animation.
- [ ] The resume is reachable in one click from any scroll position.
- [ ] With reduced motion on, every act is complete and every transition becomes a simple crossfade.
- [ ] Phones see a clean static page with the essentials and the resume, never a broken animation.
- [ ] First visible frame of Act I in under 2 seconds; heavier assets for later acts load while the visitor reads Act I.

### Out of scope for v1

Full mobile version, blog, multilingual pages, music (parked).

## The lore: from the farthest future to the first machine

**The descent zooms in: a galaxy, one planet, one city, one room, one machine.** Each era is still a future someone dreamed of, but now they nest inside each other. Humanity's reach across the stars contracts back to its one starting point, Earth; Earth narrows to a room in Kuala Lumpur at noon; and inside that room's PC is 1999, the future people dreamed of when the web was new, where the work itself lives.

| Act | Year | Era title | The dream | On screen | Carries |
| --- | --- | --- | --- | --- | --- |
| I | 2999 | The Stellar Frontier | Humanity among the stars | A realistic night sky that becomes a star map of a colonised galaxy | Greeting and name; skills, one star per tool |
| II | 2099 | The Neon Atlas | A wired, holographic Earth | A spinning hologram Earth in a cyberpunk HUD | What comes next: Full Stack Developer at BizPal by Simplify now, a PhD at Monash University Malaysia from 2028, focus, research, languages |
| III | Now | The Spatial Continuum | One person, one room, one PC | A bedroom in Kuala Lumpur at noon, in toon-shaded 3D | Identity, education, about, origin and the photo board, the lab, philosophy, contact links, resume |
| IV | 1999 | The Silicon Mirage | Cyberspace | A cyber deck: grid horizon, cartridge rack, terminal windows | Every project, the console, architecture diagrams, the contact form |

The names were settled on 6 Dec 2026.

### The descent in one line

```
[ 2999 Star map ] ──contraction──▶ [ 2099 Hologram Earth ] ──noon──▶ [ Now · the room ] ──boot──▶ [ 1999 Works ]
 Galactic reach                     One planet                         One room, one PC                Inside the machine
```

### Rules of the world

1. **Every transition passes through one point of light.** The prologue's star becomes Sol in the night sky; the galaxy contracts back to Sol alone; the hologram whites out into the noon sun; the PC's screen powers on from a single dot. The time machine cuts in at those points (see the prologue).
2. **One persistent thread.** The timeline gauge on the right edge is always present and morphs with the era (see the scroll engine section).
3. **Read when still.** Motion happens between reading positions; when scrolling stops inside an act, everything is legible.
4. **Each act has one hero interaction.** Star cards, the globe's windows, the room's objects, the CLI console. Everything else supports it.
5. **Realistic for the future, toon for now.** The star, the star map, the hologram Earth and the sun are rendered realistically; the room and the city outside it are toon-shaded 3D, in the look of the prologue's arms; 1999 keeps its lo-fi CRT.
6. **Original art only.** No franchise imagery, operating-system or hardware branding, university crests or borrowed sounds.
7. **Reduced motion is a first-class version**, not a broken one: same acts, crossfades instead of transformations.

## The descent: page structure and scroll map

**The home page is one pinned, scrubbed scroll mapped in about 1,100 "map vh": four acts of 150–350 vh each, joined by three transitions of 100 vh.** Scrolling back up plays everything in reverse, so the descent can be rewound. The page scrolls two viewport heights for every map vh (`SCROLL_PACE = 2` in the scroll map, set on 7 Nov 2026 because details went by too fast at one), so the full descent is about 2,200 viewport heights of scrolling. The pace is one number; every range below stays in map vh.

### Scroll map (draft for the restructure, to be tuned in the grey box)

| Scroll range | Beat | On screen | What moves | Rests at |
| --- | --- | --- | --- | --- |
| 0–150 vh | Act I · 2999 | The prologue, then a night sky that becomes a star map | The star rises out of the palms; the sky drifts; the greeting resolves; the sky tilts into the map and routes draw out from Sol | Landing (0 vh), greeting (40 vh), star map (100 vh) |
| 150–250 vh | Transition A · Contraction | The galaxy goes dark ring by ring, down to Sol; a dive to Earth | Systems wink out from the rim; one star holds; the camera passes the orbits; a scan turns Earth into a hologram | — |
| 250–400 vh | Act II · 2099 | A spinning hologram Earth in a cyberpunk HUD | Earth spins; windows unfold from places as they turn into view | Earth (280 vh), windows (340 vh) |
| 400–500 vh | Transition B · Noon | White-out, the noon sun, Kuala Lumpur and the campus through a window, the room | The hologram brightens to white; the white contracts into the sun; the camera pulls back through a window into the room | — |
| 500–650 vh | Act III · Now | A bedroom in Kuala Lumpur at noon, in toon-shaded 3D | Dust drifts in the sunbeam; the objects open on hover | The room (520 vh), then the object groups (560, 600 vh) |
| 650–750 vh | Transition C · Boot | Into the PC; the screen becomes a CRT and boots | Push into the monitor; the glass bulges; a dot, a line, the picture; boot text; the grid draws in | — |
| 750–1,100 vh | Act IV · 1999 | Cyber deck: grid horizon, cartridge rack, terminal windows, the mail window | Cartridges slide out one per project; windows open; the console types | The grid (780 vh), one rest per project (from 820 vh), the console (1,030 vh), contact (1,080 vh) |

### Routes

| Route | Holds |
| --- | --- |
| `/` | The descent (desktop) or the static summary page (phones and small screens) |
| `/projects/<slug>` | A case study per project, opened from its cartridge in Act IV; styled as a 1999 window but readable |
| `/resume` | Plain, printable resume; source of `resume.pdf` and `resume.json` |
| `/colophon` | How it was built, credits and licences |
| `/404` | A "lost in time" page |

### Ways out of the scroll

- **Timeline gauge:** clicking a year jumps (with a fast scrubbed travel) to that act; a small "Resume" item sits at its base in every era.
- **Keyboard:** Page Down and Space step to the next rest point; Home and End jump to 2999 and 1999.
- **Deep links:** `#stars`, `#earth`, `#room`, `#works` and `#contact` land on the right rest point with the scene already built.
- **Skip link:** the first focusable element is "Skip the journey: go to resume".

## Prologue: the time machine

**Every visit starts in dark space with one star held in two cupped palms: hold to travel straight to an era, or scroll to take the full descent.** It adds no scroll length. Storyboard frames P1–P4 show it.

### How it works

1. **Landing (0 vh):** black space and two arms held out toward the viewer, palms up and cupped together, holding one star just above them. The arms run back into the darkness. In hi-fi (as built) the arms are a toon-shaded 3D model and the star has its own realistic glare shader; the lo-fi fallback draws the palms in SVG with a soft wavy hint ring. One quiet two-line hint sits below the hands: "Hold to travel · Scroll to descend".
2. **Hold:** pressing and holding the light charges the machine, 1.5 s per era, and a readout above the hands shows the destination as it changes: 1.5 s → 2099, 3 s → Now, 4.5 s or more → 1999. Particles stream in from the screen edges and accelerate toward the light, denser as the charge builds. The particles, the light and the palms take the destination's colour and crossfade (300 ms) at each step: iris (2999) → neon magenta (2099) → noon amber (Now) → phosphor (1999). In hi-fi the star itself shows the charge (it grows, throws embers and flares at each era); the lo-fi version keeps the three-segment ring.
3. **Release:** under 1.5 s cancels and the particles drift back out. The machine only travels back in time: 2999 is where the visitor already is, so it is never a destination, and the readout stays blank until 2099 is reached. Otherwise the travel below plays, and the visitor lands at that act's first rest point. The gauge and normal scrolling work from there, in both directions.
4. **Refuse:** scrolling instead dismisses the machine. The star rises out of the palms into the night sky of Act I and becomes Sol, and the descent begins as planned.

The prologue keeps a calm rhythm, with no exception: the star breathes and twinkles on an 8 s loop and the palms' light follows it. In the lo-fi version a slow wave travels round the hint ring, which sends one soft ripple outward every 8 s, and on hover or focus the ring tightens toward the light and brightens (300 ms); in hi-fi the star brightens instead.

### Travel: a match cut on the light

**Decided 6 Dec 2026; it replaces v2's constellation loading screen and its signs.** Every transition already passes through one point of light in the middle of the screen, so a jump reuses them instead of playing a separate loading screen:

1. **The light alone.** On release, the hands and the particles fade (400 ms); the star stays in the middle of the screen, still breathing, with the destination's year and title above it.
2. **The match cut.** Under the star, the page jumps to the destination's incoming transition at the moment its own light sits in the same place, and the held star crossfades into it (same position and size), so the cut cannot be seen:

   | Destination | Cuts to | Its light |
   | --- | --- | --- |
   | 2099 | Transition A at about 190 vh (frame A-2) | Sol, the last star left |
   | Now | Transition B at about 440 vh (frame B-2) | The noon sun |
   | 1999 | Transition C at about 700 vh (frame C-2) | The CRT's power-on dot |

3. **The quote.** The destination's quote fades in under the light and holds for about 1.5 s. If the destination is still loading, the light keeps breathing and the quote stays until it is ready; this is the only loading state.
4. **The rest of the way.** The page then scrolls itself through the remainder of that transition to the act's first rest point (about 3 s, eased), playing the scrub exactly as if the visitor had scrolled it. About 5 s pass from release to arrival, as with the old loading screen.
5. **Control.** Escape while the light is alone returns to the prologue. Any scroll or key during the self-scroll stops it at once and hands the page back; nothing ever fights the visitor. The skip-to-resume link works throughout.

Quotes live in the era records with their sources. Chosen on 6 Dec 2026 (each wording checked against its source before it ships):

| Destination | Quote | Source |
| --- | --- | --- |
| 2099 · The Neon Atlas | "Look again at that dot. That's here. That's home. That's us." | Carl Sagan, *Pale Blue Dot* (1994) |
| Now · The Spatial Continuum | "Henceforth space by itself, and time by itself, are doomed to fade away into mere shadows…" | Hermann Minkowski, "Space and Time" (1908), translated by W. Perrett and G. B. Jeffery |
| 1999 · The Silicon Mirage | "We will create a civilization of the Mind in Cyberspace." | John Perry Barlow, *A Declaration of the Independence of Cyberspace* (1996) |

### Rules

- **Keyboard:** hold Space or Enter on the focused light, or press 2, 3 or 4 to travel straight to 2099, Now or 1999 (their places on the timeline); Escape cancels.
- **Discoverable but optional:** the text hint fades after 6 s while the light keeps its slow 8 s breath; the machine never blocks scrolling.
- **Reduced motion:** the hold still works on the same 1.5 s steps, with no particles, breathing or embers. The travel shows the light and the quote, then crossfades to the destination's first rest point, with no self-scroll.
- **Return visits:** the same prologue; no forced replay of anything already seen.
- **Mobile (under consideration):** the time machine could become the main way to move between eras on phones, landing in a lighter, touch-friendly version of each act.

## Storyboard plan

**Before any build, the motion is designed in three passes: a beat sheet (the scroll map above), about 30 storyboard frames (including the time-machine prologue), and a grey-box scroll prototype you can actually scroll.** Each pass is cheap to change; code and art come only after the prototype feels right. The restructure was storyboarded first ("Storyboard v2", drawn 27 Nov 2026 and updated 6 Dec 2026); its grey box comes next.

### The frames (storyboard v2, 35 frames)

| Block | Frames | Key moments to draw |
| --- | --- | --- |
| Prologue | 4 | Palms holding the star at rest · charging with the particle surge and year readout · release: the hands fade, the light alone · travel: the match cut to each destination's light, with the quote |
| Act I · 2999 | 5 | The star rises into the night sky · the greeting · the star map, one star per tool · hover a landmark star: its card · hover an unlabelled star: its name |
| Transition A · Contraction | 3 | The outer rings go dark · Sol alone · the dive to Earth and the hologram scan |
| Act II · 2099 | 3 | The hologram Earth spins · windows point in from places · hover: the spin stops |
| Transition B · Noon | 4 | Into the white · the white is the noon sun · Kuala Lumpur and the campus through a window · the room around the window |
| Act III · Now | 6 | The room at rest, its objects marked · the PC: the lab · the bookshelf: philosophy · the window: the campus and education · the student card: identity · the photo board: origin and more |
| Transition C · Boot | 3 | Into the monitor · the CRT powers on · boot to the grid |
| Act IV · 1999 | 7 | Grid horizon and cartridge rack · cartridge sliding out · project window open · the architecture tab · CLI console mid-query · the last window closing · the mail window at the end |

The gauge appears in every frame, so its morph can be checked across the whole board. P1–P2 and Act IV's five v2 frames are copied from the previous board, each with a note on what changes.

### What every frame records

- Scroll position (vh) and the act or transition it belongs to.
- Layout sketch: what is where, rough sizes.
- Motion notes: what moves, from where to where, easing, and whether it is scrubbed (tied to scroll) or triggered (plays once).
- Content shown: which data record, if any.
- Interaction: what the cursor or keyboard can do here.
- Reduced-motion version: what the visitor sees instead.

### Tools

- **Frames:** Figma (free education plan); rough greyscale sketches are enough. A frame template with the fields above keeps every frame comparable. The board: [Four Eras — Storyboard](https://www.figma.com/design/xIS9BkotXQYD09nHclLayh). Its "Storyboard v2" page holds the restructure, with the scroll map, the name options and the open questions on its cover; the previous board is kept on its own page, marked superseded.
- **Animatic (optional):** export the frames and time them to the scroll map in a video editor, to judge pacing before coding.
- **Grey-box prototype:** a plain page of labelled boxes with the real pinning and scroll lengths in GSAP ScrollTrigger, plus on-screen scroll markers. It becomes the skeleton of the real build.

## Content per act

**Content stays in typed data files (YAML and MDX with schemas); each act's scene reads only the records it shows.** Text must survive being shown on a star chart, in a hologram window, on a card in a toon room or in a CRT window, so keep it short.

| Act | Shows | Fields | Limits |
| --- | --- | --- | --- |
| I · 2999 | Greeting line, name, headline; every skill as a star, grouped into sectors | profile (name, greeting, headline); skills: group → sector; tool → star (name, tier, evidence projects, first used, `landmark`) | Greeting ≤ 14 words; a landmark card ≤ 40 words; about one tool in five a landmark |
| II · 2099 | What comes next, in windows pinned to places: from now (BizPal by Simplify) to next (a PhD at Monash from 2028) | current role (organisation, role, since, place), next step (institution, start, field, place), focus, research status, languages | ≤ 25 words a window; 4–6 windows |
| III · Now | Identity, education, about, origin and the photo board, the lab, philosophy, contact links and resume, each on an object in the room | profile (name, headline, pitch, home, where you studied), education, about (≤ 100 words), origin (≤ 60 words), photos (image, caption, story ≤ 40 words), lab facts, philosophy (closing line + 60–100 words), contact channels | One card per object; ≤ 80 words a card |
| IV · 1999 | Every project as a cartridge and window; architecture diagrams; CLI answers; the contact form | title, cartridge label, summary, role, period, status, tags, highlight metric with source, links, CLI facts; architecture stages; contact channels | Summary ≤ 140 characters; ≤ 6 tags; CLI facts ≤ 10 per project |

### Rules

- **Tiers, not fake precision.** A star's size and brightness, and every card, show a labelled tier (Daily, Comfortable, Familiar); no percentages.
- **Every number names its source**, exactly as in v1: the schema requires `source` on highlight metrics.
- **Readable at rest.** Every text block has a rest position where it is static, high-contrast and selectable.
- **The static mobile page and `/resume` render from the same records**, so nothing drifts.
- **CLI answers come from data**, not hand-typed strings: `run cartridge_02.exe` prints that project's title, stack, status and highlight.
- **Travel quotes live in the era records** as `quote { text, by, source }`; like every number, every quote names its source.

## Your content inventory (draft)

**Most of the site can be drafted from work you have already done; the gaps are personal details, dates, links and confirmed numbers.** Items marked \[add\] or \[confirm\] need your input before launch.

Since the restructure (6 Dec 2026): the greeting and the skills table feed Act I; the profile, About, education and philosophy drafts feed the objects in the room (Act III) and the static mobile page; the projects table feeds Act IV, where every project is a cartridge.

### Greeting (Act I, from your draft)

> I build systems at the edge of thought. Welcome to the quiet future.

The greeting was written for v2's glass act and may want rewording for the galactic opening \[confirm\].

Identity (the student card in the room carries it since the restructure): Computer Science (Honours) graduate, Monash University Malaysia (Oct 2022 – Dec 2026) · Full Stack Developer at BizPal by Simplify, Johor · from Johor, studied in Kuala Lumpur (UTC+8). Focus (deep learning research) moves to Act II, and so does what comes next: BizPal now, a PhD at Monash University Malaysia from early 2028.

### Profile

| Field | Draft |
| --- | --- |
| Name | Chong Chi Yang ("ccy" on the site; full name on the resume and PDF) |
| Headline | Computer Science (Honours) graduate, Monash University Malaysia · Full Stack Developer at BizPal by Simplify · deep learning research: small-data ML, efficient LLM inference, reservoir computing |
| Pitch | I build ML systems that hold up under scrutiny, from small-sample biology to running LLMs on consumer GPUs. |
| Location | Johor, Malaysia (UTC+8); the room in Act III is in Kuala Lumpur, where you studied |
| Now and next | Full Stack Developer at BizPal by Simplify, Johor, since Sep 2026; a PhD at Monash University Malaysia from early 2028 (planned), in deep learning or reservoir computing |
| Target roles | None shown for now: working at BizPal, then the PhD from 2028 |
| Languages | Mandarin (native) · English (professional) · Malay (basic) |
| Links | GitHub \[add\] · LinkedIn \[add\] · email on your own domain (see privacy) |

### About (draft, 97 words; rewritten 7 Dec 2026 for graduated and working)

> I'm ccy, a Computer Science (Honours) graduate of Monash University Malaysia and now a Full Stack Developer at BizPal by Simplify, working across AWS, React and PostgreSQL. In machine learning I like the part after the demo works: checking that results survive proper validation, and making models cheap enough to run. My final-year project fused protein language model embeddings with mass-spectrometry data and taught me more about honest evaluation than any lecture. On my own RTX 5070 Ti, I benchmark what quantization costs. From 2028, I plan to start a PhD in deep learning or reservoir computing.

Quick facts: based in Johor (UTC+8) · Bachelor of Computer Science (Honours), Monash University Malaysia (2026) · Full Stack Developer at BizPal by Simplify · research on deep learning with very small proteomic datasets · runs a local AI lab on an RTX 5070 Ti · self-hosts services behind CGNAT.

### Education

| Field | Draft |
| --- | --- |
| Institution | Monash University Malaysia |
| Degree | Bachelor of Computer Science (Honours) |
| Dates | Oct 2022 – Dec 2026 (graduated 1 Dec 2026) |
| Grade | WAM \[add, optional\] |
| Final year project | Multimodal deep learning for small-sample proteomics \[confirm final title\] |
| Relevant units | \[add up to 6\] |

### Experience

| Organisation | Role | Dates | Place | Resume bullets |
| --- | --- | --- | --- | --- |
| BizPal by Simplify | Full Stack Developer | Sep 2026 – present | Johor | AWS infrastructure · React front end · PostgreSQL database and APIs (wording to polish; nothing confidential) |

### Photos for the board (Act III)

Up to six photos, each with a caption and a short story (≤ 40 words): placeholders for now, to be found during development (7 Dec 2026). The photo of home (Johor) carries the origin note. Your own photos only: no other people's faces without their consent, nothing that shows where you live, and no screens showing work or unpublished data. The build re-encodes every photo, which also strips its location metadata.

Suggested set (6 Dec 2026), chosen so each photo is easy to take or find and points somewhere else on the site:

| Photo | Caption idea | Points to |
| --- | --- | --- |
| A familiar view near home in Johor: a street, the sea, a hawker stall (not the house) | Home | The origin note |
| Your mortarboard, gown or certificate on the desk | Graduated, 2026 | Education (the campus in the window) |
| A favourite study spot on campus | Where the final-year project happened | Cartridge 1 |
| Your PC, or a terminal mid-benchmark | The lab | The PC; cartridge 2 |
| Any phone photo of the night sky or the moon | Where it starts | The star in the palms; Act I |
| The Kuala Lumpur skyline from where you lived | The view | The window; Transition B |



### Projects

| # | Project | Placement | Card summary (draft) | Highlight and its source | Needed from you |
| --- | --- | --- | --- | --- | --- |
| 1 | Small-sample multimodal deep learning (final year project and paper) | Featured | A PyTorch model fusing ESM-2 protein embeddings with LC-MS abundances, and a benchmark of what helps when samples are scarce. | An ablation or permutation-test result, quoted from the current manuscript \[add number and section\] | Final title, paper status, link to the existing repository that credits both supervisors, 1–2 figures |
| 2 | LLM quantization and inference benchmark | Featured | What GGUF Q4–Q6, AWQ, GPTQ, EXL3, FP8 and NF4 cost in quality, latency, VRAM and power on an RTX 5070 Ti. | Best quality-per-GB format, using KL divergence against an FP16 reference \[add from results\] | Results CSV (it feeds the era charts), repository link, status |
| 3 | Recovery Companion | Featured \[confirm\] | A cross-platform harm-reduction app (Flutter, Firebase) that swaps gambling's reward loop for effort-based progress, then tapers itself out. | Design decisions rather than a metric: no cash-equivalent rewards; server-authoritative rewards and streaks | Implementation status, screenshots or mock-ups, repository or demo |
| 4 | This website, "Four Eras" | Featured once the era engine ships | One content model, four complete visual eras and a resume pipeline, under strict performance and accessibility budgets. | Lighthouse scores and payload sizes, taken from CI | Nothing; it documents itself |
| 5 | Self-hosting behind CGNAT | Lab entry | A public game server from a home connection behind CGNAT, through an Oracle Cloud VPS, a WireGuard tunnel and Cloudflare DNS. | Diagnosed an ISP routing detour with IPv4 and IPv6 traceroutes | A simple network diagram |
| 6 | Reservoir computing study | Lab entry | From-scratch echo state network, RNN, LSTM and spiking liquid state machine, compared on the Mackey-Glass chaotic series. | Teacher-forced NRMSE: ESN 0.0012, LSTM 0.0116, RNN 0.0369 \[re-run and confirm before publishing\] | Repository link |

Since the restructure every project, lab entries included, is a cartridge in Act IV (6 Dec 2026); `featured` now only sets the order and what the static page and the resume show.

### Skills (draft groups)

| Group | Skills and their evidence |
| --- | --- |
| Languages | Python (projects 1, 2, 6) · Dart (3) · TypeScript (4) · SQL \[confirm\] |
| Machine learning | PyTorch · protein language models (ESM-2) · attention and multimodal fusion · SHAP · leakage-safe cross-validation · ablations and permutation tests · transfer learning |
| LLM inference | GGUF, AWQ, GPTQ, EXL3, FP8, NF4 · inference engines \[confirm which you used\] · KL-divergence evaluation · latency and VRAM profiling · OpenVINO on an NPU (explored) |
| Apps and web | Flutter · Firebase (Firestore) · Astro · React (BizPal) · PostgreSQL and APIs (BizPal) |
| Infrastructure | Linux · WireGuard · Oracle Cloud · Cloudflare (DNS, proxy, Workers) · Git · AWS (BizPal) |
| Research | IEEE-format paper writing · responding to peer review |

Since the restructure the groups are the star map's sectors and every tool is a star (6 Dec 2026): Machine Learning, LLM Inference, Apps and Web, Infrastructure, Research and Languages, so every star can point at a real project. Since 7 Dec 2026 a star's evidence can also be work: React, PostgreSQL and AWS point at BizPal.

### Philosophy (Act III, the bookshelf; draft)

> \[rewrite\]. v2's closing line, "Before there was silicon or steam, there was only the desire to weave order from the void.", was written for 1350 and no longer fits now that the descent ends in 1999.

&#91;TBD (7 Dec 2026): 60–100 words in your own voice: why you build, what draws you to small-data problems and efficient systems, and what kind of work you want next.\]

Origin note (≤ 60 words, on the photo of home): \[TBD (7 Dec 2026): where you started with computing, and the moment it became more than coursework\].

### Claims audit before launch

If your current resume still carries the final-year-project paragraph drafted in September, replace its figures. The STRING enrichment p-value, the 67-biomarker list and the description of SFI-Hybrid imputation (that code path actually ran KNN imputation) do not match the rewritten paper, which makes no biology claims.

- [ ] Every number on the site appears in the current manuscript or a results file, worded the way the source words it.
- [ ] Paper status follows reality: "in preparation", then "submitted to RECOMB 2027" only once it is submitted, then "under review", then "accepted".
- [ ] The case study's limitations section states N = 9 plainly, and explains that this is why the work became a benchmark study.

## Personal details and privacy

**Publish enough to be contacted and verified, and nothing that helps someone impersonate you or find your home.** Several details that traditional Malaysian resumes include should stay off a public website.

| Detail | On the site | On the PDF you send | Why |
| --- | --- | --- | --- |
| Full name and preferred name | Yes | Yes | — |
| Email on your own domain | Yes, obfuscated | Yes | Contactable without exposing your personal inbox |
| LinkedIn, GitHub | Yes | Yes | Verification |
| Location | "Johor, Malaysia"; the room in Act III is set in Kuala Lumpur, where you studied (city only; the room is illustrative) | "Johor, Malaysia" | Enough for location fit, nothing that pins a home |
| Phone number | No | Private copy only | Public numbers attract scraping and scam calls |
| Street address | No | No | Not needed before an offer |
| IC (MyKad) number | No | No | Identity-theft risk; never required on a resume |
| Date of birth or age | No | No | Not job-relevant; invites age bias |
| Race, religion, marital status | No | No | Not job-relevant |
| Photo | Optional | Optional | Common in Malaysia; one professional headshot if used |
| Photos on the room's board | Yes, your own | No | They add character; no other people's faces without consent, nothing that locates your home, no work screens; location metadata stripped at build |
| WAM or grades | Optional | Optional | Include only if it strengthens the application |
| Salary expectation | No | Only when asked | Discuss it in conversation |
| Referees | No | "Available on request" | Their details are theirs to share |

### Setup details

- **Domain email:** route an address such as `hello@cccy.im` to your personal inbox with Cloudflare Email Routing. If it attracts spam, change the address without touching your real inbox.
- **Showing the email:** build the `mailto:` link with JavaScript and add a "Copy email" button; without JavaScript, show `hello [at] cccy.im` as text.
- **Two PDFs:** CI builds the public PDF with no phone number. A private PDF with your phone number is built locally from an environment flag, ignored by Git, and only ever attached to applications.
- **Collaborators and unpublished work:** name the lab, your supervisor and wet-lab colleagues only with their permission. Publish no raw data or figures beyond what the paper reports, and check the target venue's preprint and anonymity rules before describing unpublished results in detail.
- **Analytics:** Cloudflare Web Analytics is cookie-free, so no consent banner is needed. Collect nothing else.
- **Public repository:** keep `.env` files and the private PDF out of Git, and scan the history for secrets (for example with gitleaks) before making the repository public.
- **AI-tool disclosure (optional):** one honest line in the colophon on how AI tools helped build the site. For AI roles this tends to build trust rather than cost it.

## Scroll engine and timeline gauge

**One master scroll timeline drives everything: each act and transition is a GSAP timeline nested at its vh range, scrubbed by ScrollTrigger, and each scene loads its own assets and code just before it is needed.**

### How it works

1. **Scenes.** Every act and transition is a module exporting `mount()`, `timeline()` and `unmount()`. A registry places them on the master timeline by vh range.
2. **Pinning.** One pinned stage (a full-viewport container); scenes are layers inside it, so the page never jumps between sections.
3. **Scrub vs trigger.** Transitions and ambient motion are scrubbed (they follow the scroll, both directions). Small flourishes (a cartridge click, a gauge settle) are triggered once per visit when their rest point is reached.
4. **Rest points.** Each act defines snap-free rest positions; ScrollTrigger labels mark them, and keyboard paging moves between them.
5. **Smooth scroll.** Native scrolling by default. A smoothing library (such as Lenis) is optional and decided in the prototype; it must never break keyboard scrolling or anchors.
6. **Loading.** Act I's assets load first. Each later scene preloads when the visitor is one scene away, and unmounts heavy parts (WebGL, particles) once two scenes behind. One exception since R8: the room's code (about 8 KB; three.js is already there for the prologue) loads and compiles its shaders while the visitor rests on the prologue, because doing it one scene ahead stopped the scroll for up to half a second.
7. **Rendering budget per layer:** DOM and CSS for text and UI; SVG for line art; the one shared three.js canvas for the prologue and the toon room; one 2D canvas for the star map, the hologram Earth and the sun; canvas for particles and the 1999 grid. Things are painted once and then only moved or faded; what must change every frame goes into a canvas that is redrawn anyway.
8. **Reduced motion.** `prefers-reduced-motion` swaps the master timeline for a simple version: acts stacked vertically, transitions replaced by 300 ms crossfades, no scrubbing.

```ts
// scenes/registry.ts — vh ranges from the scroll map (scene ids proposed for the restructure)
export const SCENES = [
  { id: 'act-2999',    from: 0,   to: 150,  load: () => import('./act-2999') },
  { id: 'contraction', from: 150, to: 250,  load: () => import('./t-contraction') },
  { id: 'act-2099',    from: 250, to: 400,  load: () => import('./act-2099') },
  { id: 'noon',        from: 400, to: 500,  load: () => import('./t-noon') },
  { id: 'act-now',     from: 500, to: 650,  load: () => import('./act-now') },
  { id: 'boot',        from: 650, to: 750,  load: () => import('./t-boot') },
  { id: 'act-1999',    from: 750, to: 1100, load: () => import('./act-1999') },
] as const;
```

### The timeline gauge

Fixed to the right edge in every era; it shows progress through time, lets visitors jump between acts, and always offers the resume.

| Era | Form | Progress shown as | Morph out (during the next transition) |
| --- | --- | --- | --- |
| 2999 | A star-chart hairline with fine ticks and a year readout (2999.00) | A small star sliding down the hairline | The ticks go out from the bottom up, like the systems in Transition A |
| 2099 | A segmented neon bar with a glitching readout | Magenta segments filling downward | The segments white out with the rest of the screen in Transition B |
| Now | A plain modern hairline on a white card; the readout shows today's date | A dot sliding down | The line bulges with the CRT and becomes the pixel scrollbar in Transition C |
| 1999 | A chunky pixel scrollbar with arrow buttons (as built) | A bevelled thumb; the year counts down in a bitmap font | — (the end) |

It is a single component with four skins; its morph is part of each transition's timeline. It is a real `<nav>` with four labelled links plus the resume link, keyboard-operable, with visible focus in every skin. Built in R8. Since M7 the two step arrows exist in every era: drawn in 1999, and shown elsewhere when the keyboard reaches them, so a screen reader can reach every rest point and hears which one it has come to.
- **Narrow screens (under 900 px, so always the stacked page):** the words take the gauge's gutter, so the timeline goes and only its Resume item stays, in the corner on a solid ground (fixed 13 Dec 2026: until then the timeline lay over the words).

### Data and parity

All text comes from the content records. The static mobile page, `/resume` and the descent render from the same data, and a test checks that every featured record appears in each.

## Act I · 2999 · The Stellar Frontier

**A realistic night sky that becomes the map of a galaxy humanity has colonised: every skill is a charted star, and every route runs back to one starting star.** It follows the prologue directly and reuses its star, so it must load fast and stay calm.

### Palette (dark only)

| Token | Hex | Used for | Contrast on #04060B |
| --- | --- | --- | --- |
| `--bg` deep space | #04060B | Sky | — |
| `--glass` | #0D1724 at 88% | Star cards | — |
| `--text` | #EAF6FB | Greeting, card text | 18.4:1 (16.7:1 on glass) |
| `--muted` | #9DB4C0 | Labels, sector names, name tags | 9.4:1 (8.5:1 on glass) |
| `--iris` | #9FE7F5 | Routes, rings, links, focus ring | 14.7:1 (13.3:1 on glass) |
| `--sol` | #FFD27A | Sol, the home star; never body text | 14.2:1 |

### Type

Space Grotesk for display, Inter for text, JetBrains Mono for the HUD and name tags (all OFL, already installed for v2's 2099).

### Scene

- **Entry (0–20 vh):** the prologue. Scrolling lifts the star out of the palms; the arms sink into the dark; the star becomes Sol among the stars.
- **Night sky:** thousands of stars at three depths, a faint galactic band and thin nebula dust. It drifts slowly (about 120 s a sweep) with parallax between the depths, and every star twinkles like the held star, on the 8 s breath. Background stars are never interactive.
- **Greeting (40 vh rest):** name, greeting and headline resolve word by word over a soft dark vignette, once per visit.
- **Star map (100 vh rest):** the sky tilts back into a map. Sol sits at the centre, soft territory rings show how far humanity reached, and routes run out from Sol through the charted systems. One sector per skill group; **one star per tool**, its size and brightness set by its tier. A few landmark stars carry a permanent label and a full card; every other tool star is unlabelled but still shows its name when hovered or focused. A small HUD corner counts what is charted.
- **Easy to extend:** a tool's position comes from its sector and a hash of its id, so adding a tool to `skills.yaml` adds a star without moving any other; `landmark: true` gives it a label and a card.
- **Exit (120–150 vh):** the map pulls out ahead of Transition A.

### Hero interaction

The star cards. Hovering or focusing an unlabelled star shows a small name tag (name and tier); a landmark star opens a glass card with its sector, name, tier, when it was first used and the projects that prove it, each linking straight to its cartridge in 1999. The card stays open while the pointer moves onto it. Keyboard: Tab moves between sectors, arrow keys between the stars of a sector, Enter opens a card, Escape closes it. Touch: tap opens, tap elsewhere closes.

### Motion

Ambient drift and twinkle, nothing faster than 8 s; the tilt into the map and the routes are scrubbed; cards open in 300 ms, `cubic-bezier(0.2, 0.8, 0.2, 1)`.

### Rendering

Realistic: points at three depths, the prologue star's glare on the brightest stars and on Sol, thin lines for routes and rings. Built in R4 as one 2D canvas behind Act I and Transition A, with the glare shader ported to plain arithmetic (see R4); the same name tags and cards (DOM) sit on top. Fallback: an SVG map.

### Avoid

Labelling every star; starship or franchise sci-fi iconography; text over the bright galactic band without the vignette.

## Act II · 2099 · The Neon Atlas

**A hologram Earth spinning inside a cyberpunk HUD, with windows pointing in from places on the globe.** It is the near future, so it carries what comes next: from a Full Stack Developer role at BizPal by Simplify now to a PhD at Monash University Malaysia in 2028.

### Palette

| Token | Hex | Used for | Contrast on #0B0614 |
| --- | --- | --- | --- |
| `--bg` | #0B0614 | Background | — |
| `--panel` | #140A22 at 94% | Windows | — |
| `--text` | #F2EAFF | Window text | 17.1:1 (16.4:1 on panels) |
| `--muted` | #C9B8E8 | Labels, coordinates | 11.0:1 (10.5:1) |
| `--magenta` | #FF3DF0 | Title bars, coastlines, HUD corners; large text only | 6.8:1 (6.5:1) |
| `--cyan` | #3DF2FF | Globe lines, leader lines, links, focus ring | 14.6:1 (14.0:1) |

Long text uses `--text` on panels, never neon.

### Type

Chakra Petch for the HUD and window titles (OFL; installed in R5 from `@fontsource/chakra-petch`, weights 500 and 600), Inter for window text, JetBrains Mono for coordinates.

### Scene

- **Arrival (250 vh):** the hologram Earth from Transition A's scan, centred and tilted, Southeast Asia turning into view.
- **Earth (280 vh rest):** it spins (one turn in about 40 s, and scrolling adds to the turn) inside a HUD: corner brackets, a title tag (THE NEON ATLAS // 2099), coordinates, a signal readout, faint scanlines, city lights on the night side.
- **Windows (340 vh rest):** as their anchors turn into view, windows unfold, each tied by a leader line to a point on the globe: cut corners, a coded title bar, a neon border. Windows whose anchors go round the far side fold away.
- **Exit (380–400 vh):** the windows fold, and the globe turns to face Kuala Lumpur and brightens.

### Content (chosen 6 Dec 2026: what comes next)

**What comes next**, because this is the near-future act: the path from where you are now to where you are heading. The descent then reads: what you can do (2999), where you are heading (2099), who you are now (Now), what you have built (1999).

| Window | Anchored to | Shows |
| --- | --- | --- |
| Now | Johor | Full Stack Developer at BizPal by Simplify, since Sep 2026 |
| Next | Monash University Malaysia, Bandar Sunway | A PhD from early 2028 (planned), in deep learning or reservoir computing; it links to the final-year project and the reservoir computing study in 1999 |
| The path | A glowing arc that leaps from Johor up to the campus, marked 2028 | Drawn between the two windows as the globe turns |
| Focus | Kuala Lumpur | Deep learning research: small-data ML, efficient LLM inference, reservoir computing |
| Research | The paper's venue, once it is submitted | The paper's status, exactly as it stands |
| Languages | Malaysia | Mandarin (native) · English (professional) · Malay (basic) |

An "Open to" window was considered and dropped (6 Dec 2026): you are not seeking collaborations while working outside research, so deep learning research sits in Focus instead.

### Hero interaction

The windows. Hovering or focusing a window or its anchor stops the spin (it eases to a stop in 400 ms and resumes 1 s after the pointer leaves) and expands the window, while the others dim. Escape collapses it. Tab moves through the windows in order.

### Motion

The spin; windows unfold in 300 ms; scanlines drift; at most one small glitch flicker per 8 s, never more than three flashes a second.

### Rendering

A realistic hologram in the shared three.js canvas: a sphere with a line shader (latitudes, longitudes, coastlines), additive glow and scanlines; the windows are DOM on leader lines projected from the globe. Lo-fi fallback: an SVG globe with the same windows. **Built in R5 in the 2D cosmos canvas instead, like R4's sky** (see R5 for how and why).

### Avoid

Neon for long text; imitating any game's or film's HUD; constant glitching; company logos on the map.

## Act III · Now · The Spatial Continuum

**One bedroom in Kuala Lumpur at noon, during university, built in toon-shaded 3D in the look of the prologue's arms: a desk and a PC under a window, a bookshelf, and outside, the campus with the city skyline beyond.** Identity, education and everything personal are objects in the room.

### Palette

Room colours are flat toon tones (two per surface, with dark edge lines) and never sit behind body text; text lives on cards.

| Token | Hex | Used for | Contrast |
| --- | --- | --- | --- |
| `--wall` / `--floor` | #EFE3CF / #C8A982 | Room tones | — |
| `--line` | #3B3026 | Toon edge lines, labels on the wall | 10.1:1 on the wall |
| `--sun` | #FFF2B3 | The sunbeam | — |
| `--card` | #FFFFFF | Object cards | — |
| `--ink` | #1A1A1A | Card text | 17.4:1 |
| `--muted` | #5A5048 | Card labels | 7.8:1 |
| `--link` | #8A5A00 | Card links | 5.9:1 |
| `--amber` | #FFC857 | Object rings, a card's accent bar; never text | — |

### Type

Inter only: the present day gets the plainest type.

### Scene

- **Arrival (500 vh):** Transition B's pull-back settles in the room.
- **The room (520 vh rest):** a window on the back wall with the campus up close and the Kuala Lumpur skyline beyond, the sun beside the twin towers; a desk under it with a monitor, a PC tower, a keyboard, a notebook, a phone, a mug and a printed resume; a student card on a lanyard hanging from the monitor; a bookshelf to the right; a photo board on the wall beside the window, a wall of pinned photos, one of them home; the edge of the bed in front; noon light falling in a hard-edged patch on the floor. A quiet corner label: NOW · KUALA LUMPUR · 12:04.
- **Objects:** small amber rings mark the objects that hold information (table below).
- **Exit (630–650 vh):** the camera turns to the PC, ahead of Transition C.

| Object | Opens | Content |
| --- | --- | --- |
| The window: the campus | Education | Monash University Malaysia, degree, dates, final-year project, relevant units |
| Student card on a lanyard (a keepsake now) | Identity | Name; headline: Computer Science graduate, Monash University Malaysia (2026), Full Stack Developer at BizPal by Simplify; from Johor, studied in Kuala Lumpur; pitch |
| Notebook | About | The About text (≤ 100 words) |
| The photo board: a wall of pinned photos | Origin, and more | Each photo opens its own card: the photo of home holds the origin note (≤ 60 words); the others a caption and a short story (≤ 40 words) [add photos] |
| The PC | The lab | The GPU and what runs on it; links to those projects' cartridges |
| The bookshelf | Philosophy | The closing line and 60–100 words [rewrite]; optionally three books |
| The phone | Contact links | Email (obfuscated, as now), GitHub, LinkedIn |
| The printed resume | Resume | `/resume` and the PDF |

The campus is drawn as a stylised campus and named in text only: no crest, logo or real signage. The real campus is in Bandar Sunway, about 20 km from the twin towers, so the view takes the licence of a high floor near campus with the towers on the horizon. The room is illustrative, not your real room.

### Hero interaction

The objects. Hovering or focusing an object shows its label, then its card (300 ms), and the room dims a little around it. Tab cycles the objects in reading order, Enter opens, Escape closes; touch: tap. Card links travel to the cartridges in 1999.

### Motion

Ambient only, nothing faster than 8 s: dust drifts in the sunbeam, the curtains sway, the monitor runs a slow screensaver (the star map in miniature).

### Rendering

Toon-shaded 3D in the shared three.js canvas (decided 6 Dec 2026), with the arms' toon materials: two flat tones per surface and a dark edge line of constant screen width. Being 3D, Transition B's pull-back through the window and Transition C's push into the monitor are real camera moves. The walls, the window, the campus and the near city are low-poly toon shapes in code, and the far skyline is a flat toon backdrop. Since 12 Dec 2026 the furniture and everything on it are our own Blender models (see Models, after R8), so nothing was downloaded. The photos on the board are small textures. Lo-fi fallback: a still toon drawing of the room with the same objects as DOM hotspots; if only the models fail to load, the plain shapes they replaced stand in for them.

### Avoid

Brand logos on the PC, monitor or phone; the university's crest; clutter; photo-real textures on the room itself; text on the room's tones; other people's faces on the board without their consent; any photo that locates your home.

## Act IV · 1999 · The Silicon Mirage

**A cyber deck jacked into a neon data frontier: phosphor green on black, CRT curvature, dithered bitmaps, bevelled windows and a glowing terminal.** It is the projects act and now the last one, so it is the longest and the most substantive, and the descent ends here, at the contact window.

### Palette

| Token | Hex | Used for | Contrast on #05080A |
| --- | --- | --- | --- |
| `--bg` void | #05080A | Background | — |
| `--window` | #0B1410 | Window panes | — |
| `--text` | #C8FFD9 | Long text | 17.9:1 (16.7:1 on panes) |
| `--phosphor` | #39FF7A | Headings, terminal output | 15.1:1 |
| `--phosphor-dim` | #1FA855 | Grid lines, secondary text | 6.5:1 |
| `--cyan` | #38E8FF | Links, selection | 13.5:1 |
| `--magenta` | #FF3EC9 | Data-highway accents, warnings | 6.5:1 |
| `--amber` | #FFB000 | Cartridge labels, focus ring | 11.0:1 |

Long text uses `--text` on panes, never pure neon.

### Type

VT323 for the terminal, Pixelify Sans for window titles and labels, a clean sans (Verdana or Noto Sans) for project summaries (all free licences).

### Scene

- **Arrival (750 vh):** Transition C's boot screen; the green scanline rolls once and the wireframe grid horizon draws in under it; data packets streak along neon highways.
- **Cartridge rack:** every project is a labelled cartridge: the four featured projects and the two lab entries, six in all. Scrolling brings the next cartridge out of its bay, down to the deck and into its slot, and opens a bevelled window (title bar with minimise, maximise and close glyphs, dithered borders).
- **Project window:** summary, role, period, status, tags, the highlight metric with its source, and buttons: Open case study, Code, Paper. An ARCH tab draws the project's architecture, where it has one, as a 1999 flowchart: its stages in order, boxes and arrows in phosphor (the content of v2's 1888 architecture plate).
- **CLI console (rest point after the projects):** a terminal where visitors can type or click suggested commands: `ls projects`, `run cartridge_02.exe`, `stats quantization`, `arch 02`, `mail`, `help`. Output comes from the content data and types out at a readable speed.
- **The last window (1,050 vh):** the last project window closes, and the mail window opens.
- **Contact (1,080 vh, the final rest point):** a 1999 mail-client window: To (ccy, the address protected as now), From, Subject, Message, the Turnstile check and Send, with a status bar. On send, a modem handshake plays in the status bar (visual only, no sound), then MESSAGE SENT. Under it: the resume (PDF and `/resume`), GitHub and LinkedIn. It posts to the existing contact Worker.

### Hero interaction

The CLI console. It needs suggested-command chips for people who will not type, real keyboard input for people who will, and a visible "Skip" so it never traps the scroll. The mail window must be a normal, accessible form: real labels, clear errors in the status bar and next to the field, a sensible Tab order, and a working fallback when animation is off.

### Motion

Snappy, 0–150 ms UI; `steps()` for sprite and cursor blinks (≤ 2 blinks per second); scanlines and slight RGB fringing as overlays at low opacity. Nothing flashes more than three times a second.

### Avoid

Body text in pixel fonts; neon text on neon; operating-system logos or names; constant glitch effects that make the content hard to read.

## Transitions

**The three transitions are still the signature of the site: each one zooms from one world into the next through a single point of light, scrubbed by scroll in both directions.** Each takes 100 vh and has four stages, so it can be storyboarded in three or four frames and built in parts. The point of light is also where the time machine's travel cuts in.

| Transition | Stage 1 | Stage 2 (the point of light) | Stage 3 | Stage 4 | Main technique |
| --- | --- | --- | --- | --- | --- |
| A · Contraction (2999 → 2099) | The map pulls out; from the rim inward, systems wink out ring by ring and the routes retract | One star left, Sol, and a beat of stillness (about 10 vh) | The camera dives past the planets' orbits to the third | A scan line sweeps the planet: real Earth above it, hologram below | three.js: the star map's points fading by ring, a camera dolly, a shader mask for the scan |
| B · Noon (2099 → Now) | The camera pushes into the hologram over Kuala Lumpur; its lines brighten to white | The white contracts into the noon sun (the prologue star's shader) | Pulling back: the sun beside the twin towers, the campus below, a window frame and a curtain sliding in | The camera keeps pulling back into the room and settles | An exposure ramp in the hologram shader; the star shader for the sun; a real camera pull-back through the toon 3D room's window |
| C · Boot (Now → 1999) | The camera pushes over the desk into the monitor | The flat glass bulges into a CRT; the picture is a dot, then a line, then opens | A boot screen types with the scroll | The green scanline rolls once and the grid horizon draws in | A 3D camera push into the monitor, then Shatter's last stage (CRT curvature, scanline) and v2's power-off collapse played in reverse, in CSS and canvas |

### Shared rules

- Scrubbed both ways: scrolling up rebuilds the newer world.
- No content is shown during a transition, so nothing has to be read mid-effect.
- The timeline gauge morphs within each transition (see the scroll engine section).
- Brightness never jumps: Transition B's white-out ramps with the scroll, never as a flash.
- Reduced motion: a 300 ms crossfade replaces each transition.
- Sound hooks (parked): a low hum, a rising whoosh, a CRT power-on whine; muted by default if music is ever added.

## Resume mode

**The resume is generated, never hand-maintained: `/resume` renders the content data as a one-page, ATS-friendly layout, and CI prints it to `resume.pdf` and serialises it to `resume.json`.** Change a YAML line, push, and all three update.

The resume is reached from the printed resume on the desk in the room (Act III), from the links under the 1999 mail window, from the timeline gauge's resume link in every act, from the skip link, and from the static mobile page. The pipeline below is unchanged.

### The `/resume` page

- A plain, neutral layout that prints in black on white.
- One column with standard headings in this order: Summary, Education, Projects, Research, Experience, Skills, Awards. Empty sections drop out.
- A4 (the Malaysian standard), one page, 15–18 mm margins, 10–11 pt body text.
- Content is chosen by each record's `resume.include` flag and its `resume.bullets` (at most 3 lines), so the PDF can be tighter than the site.
- Links print as short readable text (`cccy.im/projects/…`, `github.com/…`), never "click here".
- Buttons: Download PDF, Print, View JSON.

### Print stylesheet for every page

`@media print` hides the gauge, scenes, decorations and backgrounds; sets black text on white; keeps entries whole with `break-inside: avoid`; and prints external URLs after their link text. Anyone pressing Ctrl+P on the resume, a case study or the mobile page gets something clean; the descent itself is not meant for printing.

### PDF pipeline

1. `astro build` produces the static `/resume` page.
2. A script serves `dist/` locally, opens `/resume` in Playwright's Chromium and prints it as A4 to `dist/resume.pdf`, with tagged-PDF output turned on if your version offers it.
3. CI checks the result: exactly one page (`pdfinfo`), fonts embedded (`pdffonts`), headings in the right order and your name on the first line (`pdftotext`), file under 300 KB.
4. `PRIVATE=1 npm run pdf` builds the private copy with your phone number into a Git-ignored folder; it is never deployed.
5. The download link sets `download="Fullname-Resume.pdf"`, so saved files carry your name.

If you later want finer typography than browser printing gives, a [Typst](https://typst.app/) template can read `resume.json` instead; the data model stays the same.

### `resume.json` and structured data

- An Astro endpoint (`src/pages/resume.json.ts`) serialises the same collections into the [JSON Resume](https://jsonresume.org/schema) schema: basics, education, projects, publications, work, skills, awards.
- The same data produces schema.org `Person` JSON-LD in the home page's `<head>` (name, job title, `alumniOf`, `sameAs` profile links) for search engines.

### ATS checklist

- [ ] Real, selectable text; nothing important inside images.
- [ ] One column; standard section names; embedded standard fonts.
- [ ] Dates written "Oct 2026" throughout.
- [ ] No layout tables; nothing essential in page headers or footers.
- [ ] Text extracted from the PDF reads top to bottom in the intended order.

## Technical architecture

**A static Astro 6 site in strict TypeScript, styled with plain modern CSS and deployed from GitHub to Cloudflare: no server, no database, no framework runtime in the browser.** Everything interactive is a small, lazily loaded island.

&#91;embedded content: build pipeline · one source, three outputs\]

A schema error or any failed check stops the deploy, so the live site, the PDF and the JSON always agree.

### Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Astro 6, static output | Content collections with schema validation, zero JavaScript by default, islands for the few interactive parts. The Astro team joined Cloudflare in January 2026, and Astro remains open source ([announcement](https://secure.businesswire.com/news/home/20260116386991/en/Cloudflare-Acquires-Astro-to-Accelerate-the-Future-of-High-Performance-Web-Development)) |
| Runtime | Node LTS as Astro's install docs require (22 or newer at the time of writing) | — |
| Language | TypeScript, strict | Typed content and era registry |
| Styling | Vanilla CSS: custom properties, cascade layers, native nesting | Four very different skins fight utility classes; tokens plus layers keep them apart |
| Interactivity | GSAP with ScrollTrigger for the master timeline; vanilla TypeScript scene modules; SVG for line art; three.js in one shared canvas for the prologue, the star map, the hologram Earth, the sun and the toon room; canvas for particles and the 1999 grid | GSAP is the standard for pinned, scrubbed storytelling scroll and is now free to use, plugins included; WebGL stays optional and lazily loaded |
| Content | Content collections: YAML for structured data, MDX for case studies, Zod schemas | The build fails on missing or over-long fields |
| Charts | Hand-rolled SVG or bitmap-style canvas from the benchmark CSV, inside the 1999 project windows | Full control over four looks without a heavy chart library |
| Testing | Vitest; Playwright (end-to-end, per-era screenshots, content parity); axe-core; Lighthouse CI | Each era is tested like a product |
| Code quality | ESLint, Prettier, Stylelint, `astro check` | — |
| CI/CD | GitHub Actions, deploying with Wrangler | A preview link per pull request; production from `main` |
| Hosting | Cloudflare Workers static assets on cccy.im | Cloudflare now recommends Workers static assets over Pages for new projects ([comparison](https://flaviocopes.com/cloudflare-pages-vs-workers/)); your DNS is already there |
| Analytics | Cloudflare Web Analytics | Cookie-free |
| Email | Cloudflare Email Routing | Free forwarding from your domain |

### Repository layout

```
portfolio/
├─ storyboard/                   # frame exports, scroll map, animatic (planning only)
├─ src/
│  ├─ content/                   # profile, skills, philosophy .yaml; projects/*.mdx
│  ├─ content.config.ts          # schemas for every collection
│  ├─ data/benchmark.csv         # quantization results for project visuals and the CLI
│  ├─ scenes/
│  │  ├─ registry.ts              # vh ranges from the scroll map
│  │  ├─ act-2999/ act-2099/ act-now/ act-1999/     # scene.ts, scene.css, assets/ (ids proposed)
│  │  └─ t-contraction/ t-noon/ t-boot/
│  ├─ engine/                    # master timeline, pinning, preloading, reduced-motion swap
│  ├─ components/                # TimelineGauge, StarMap, GlobeWindow, RoomObject, ProjectWindow, Cli, MailWindow …
│  ├─ layouts/                   # Descent, Mobile, CaseStudy, Resume
│  ├─ pages/                     # index, projects/[slug], resume, resume.json.ts, colophon, 404, api/contact.ts
│  └─ styles/                    # reset, tokens per act, base, print
├─ public/fonts/                 # self-hosted subset WOFF2
├─ scripts/                      # build-pdf.ts, check-pdf.ts, check-contrast.ts, gear-generator.ts
├─ tests/                        # unit/, e2e/, visual/, perf/
├─ wrangler.jsonc
└─ astro.config.mjs
```

### Content schema (excerpt)

Adjust imports to the Astro version you install; Astro 6 ships Zod 4.

```ts
// src/content.config.ts
import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const metric = z.object({
  value: z.string(),               // '0.0012'
  label: z.string(),               // 'teacher-forced NRMSE, ESN'
  source: z.string(),              // 'results/mackey_glass.csv @ a1b2c3d'
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: ({ image }) => z.object({
    title: z.string().max(60),
    summary: z.string().max(140),
    role: z.string(),
    period: z.object({ start: z.string(), end: z.string().optional() }),
    status: z.enum(['completed', 'in-progress', 'under-review', 'archived']),
    featured: z.boolean().default(false),
    order: z.number(),
    tags: z.array(z.string()).max(6),
    skills: z.array(reference('skills')),
    highlight: metric.optional(),
    links: z.object({ repo: z.url().optional(), paper: z.url().optional(), demo: z.url().optional() }),
    cover: image(),
    resume: z.object({ include: z.boolean(), bullets: z.array(z.string().max(160)).max(3) }),
  }),
});
```

### Hosting and security

- Serve the portfolio on the apex `cccy.im` (or a subdomain such as `me.cccy.im` if the apex is taken), with `www` redirecting to it.
- Keep the Minecraft DNS records exactly as they are (DNS-only, plus the SRV record); the portfolio's Worker route does not touch them.
- Do not serve the site from home (behind CGNAT) or from the Oracle VPS. Cloudflare's edge is free, faster and needs no maintenance; the VPS stays dedicated to the game server.
- Headers: a strict Content-Security-Policy (Astro 6 can generate the hashes), `Referrer-Policy`, `Permissions-Policy`, and HSTS through Cloudflare.
- The 1999 mail window posts to a Worker route (`/api/contact`) protected by Cloudflare Turnstile, which forwards the message to your inbox and stores nothing. Rate-limit it and validate every field on the server.

## Quality bar

**Heavy animation is allowed; dropped frames, unreadable text and dead ends are not.** Budgets now focus on frame rate and on loading each act just in time.

### Performance budgets (desktop)

| Measure | Budget | Checked by |
| --- | --- | --- |
| Frame rate while scrubbing any act or transition | 60 fps on the reference laptop; no frame over 33 ms in a full descent | Chrome DevTools performance trace, recorded per milestone |
| Act I visible (Largest Contentful Paint) | ≤ 2.0 s on a typical connection | Lighthouse CI |
| Cumulative Layout Shift | ≤ 0.05 | Lighthouse CI |
| Initial download before Act I is interactive | ≤ 400 KB compressed (HTML, CSS, fonts, GSAP, engine) | Size check in CI |
| Each later scene (code and assets) | ≤ 600 KB compressed, preloaded one scene ahead (the room earlier: rule 6) | Size check |
| WebGL | One shared context; nothing running for scenes two or more away; pauses when the tab is hidden | Code review, trace |
| Static mobile page | ≤ 150 KB, Lighthouse mobile ≥ 95 | Lighthouse CI |

Reference laptop: integrated graphics, 1080p, 60 Hz. Also test once on a high-refresh (120 Hz+) screen, where timing bugs show.

### Accessibility

- **Reduced motion:** a complete version with stacked acts and crossfades; tested as its own mode.
- **Readable at rest:** text ≥ 4.5:1 against what is actually behind it at each rest point (palettes list the ratios); interface parts ≥ 3:1.
- **Keyboard:** the gauge, the star map, the globe's windows, the room's objects, cartridges, the CLI and the contact form all work without a mouse, with visible focus in every act. Paging moves between rest points.
- **Screen readers:** the descent's DOM holds real headings and text in order; decorative layers are `aria-hidden`; each act is a landmark region. Only the scene on screen can be read or tabbed to.
- **Flashing:** nothing flashes more than three times a second, including the CRT effects, the hologram's glitches and Transition B's white-out (scrubbed, never sudden).
- **Escape hatch:** the skip-to-resume link and the gauge's resume link always work.

### Devices and browsers

| Context | Experience |
| --- | --- |
| Desktop and laptop, Chrome or Edge, last two versions | The full descent |
| Desktop Safari 18+ and Firefox, last two versions | The full descent; test each transition, since WebGL and blending differ |
| Phones and small windows (under about 900 px wide or, since M7, 560 px tall, which is also a laptop at 200% zoom; or touch-only) | For now, the static page: name, greeting, project cards, skills list, contact and resume. Under consideration: a mobile version driven by the time machine and its travel, with a lighter version of each act |
| No WebGL | Transitions fall back to their CSS or SVG versions |

### SEO and sharing

Unique titles and descriptions, sitemap, Person structured data from the resume data, and an Open Graph image showing the four eras as a strip from 2999 to 1999 (`npm run card` makes it from the built site; run it again when the art changes).

## Development plan

**Eight milestones, about 37–55 focused days: storyboard and grey-box prototype first, a simple live page with the resume by milestone 2, then one act and its incoming transition per milestone.** At three focused days a week that is roughly 3–4 months for the full descent; the live static page covers job applications meanwhile.

&#91;embedded content: roadmap · 8 milestones, 6 gates\]

Rows read left to right; each diamond is a gate that must pass before the next milestone starts.

Working with a coding agent: hand it one milestone at a time with this spec, the storyboard frames for that milestone and its checklist. The storyboard (M0) and the content are yours.

### M0 · Content and storyboard (4–6 days)

Write the content records (including the Act I greeting and Act IV philosophy), finish the claims audit, then draw the \~30 frames on the template and tune the scroll map.

- [ ] Every content record exists and validates.
- [ ] All frames drawn, each with scroll position, motion notes and its reduced-motion version.
- [ ] Optional animatic watched end to end; pacing notes folded into the scroll map.

### M1 · Grey-box prototype (4–6 days)

Repository, Astro, CI, content schemas; the scroll engine with grey boxes for every scene at its real vh range; rest points, keyboard paging, deep links; a placeholder gauge; the reduced-motion swap; on-screen scroll markers.

- [ ] The whole descent can be scrolled with labelled boxes, forwards and backwards.
- [ ] Pacing feels right; any change goes back into the scroll map.
- [ ] **Gate: storyboard proven.** No art before this passes.

### M2 · Static page, resume and Act I (4–6 days)

The static mobile page (shown to everyone until the descent is ready), `/resume` with PDF and JSON, deployment to cccy.im, then Act I · 2099 in full.

- [ ] Static page and resume live; the link goes into applications.
- [ ] Act I at 60 fps on the reference laptop and readable at its rest points.

### M3 · Transition A and Act II · 1999 (7–10 days)

Shatter transition, the grid horizon, cartridge rack, project windows, case-study pages and the CLI.

### M4 · Transition B and Act III · 1888 (6–9 days)

Power-loss transition, engine room, valves and gear trains (with the involute gear generator), gauges, the architecture plate.

### M5 · Transition C and Act IV · 1350 (6–9 days)

Rust-to-gold transition, constellations, the philosophy parchment, the transmutation-circle form and its Worker with Turnstile.

**Gate for each of M3–M5:**

- [ ] Matches its storyboard frames (or the frames were updated on purpose).
- [ ] 60 fps scrubbing forwards and backwards; scene stays within its size budget.
- [ ] Readable at every rest point; keyboard and reduced-motion versions complete.
- [ ] No flashing above three per second.

M3–M5 were built for version 2 (1999, 1888, 1350). The restructure keeps M3's 1999 act and Shatter's CRT stage and removes the rest (see R below).

### Hi-fi art pass (required, scheduled later)

**Everything built so far is lo-fi on purpose: vector shapes, CSS gradients and a 2D canvas, good enough to prove the motion and the pacing. Each entity must later be replaced with real textures and, wherever it is possible within the budgets, a 3D render.** Decided 5 Nov 2026; the timing is still to be set.

- **Keep the lo-fi version as the fallback.** It stays for reduced motion, devices without WebGL and slow connections, so nothing is lost where a render is not possible.
- **Same budgets.** 60 fps on the reference laptop, at most 400 KB before Act I is interactive and 600 KB per later scene, heavy assets loaded one scene ahead, one shared WebGL context.
- **What 3D costs so far (26 Nov 2026, gzipped):** three.js with its model loader 161 KB, the prologue's arms model 48 KB (104 KB on disk; it replaced the two WebXR hand models, 135 KB). Because the prologue is the first thing on screen, these about 210 KB load at the start of every desktop visit, after the page is idle and after the lo-fi hands are already showing and usable, so they do not delay the first view; they do add to it. If that needs cutting: compress the model (meshopt would roughly halve it) or replace the general loader with a small one for just this file.
- **Choose per entity:** a pre-rendered image sequence or video where the motion is fixed (scrubbed frames), real-time WebGL (three.js or OGL) where it must react to the cursor or the scroll.
- **The WebGL decision is reopened** for this pass (see Decisions).
- **Each milestone adds its entities to the register below** as it builds them.

| Entity | Where | Lo-fi now | Hi-fi target |
| --- | --- | --- | --- |
| Arms and the held star | Prologue (P1–P4) | SVG outline, radial-gradient light clipped to the palms | 3D-rendered hands with real skin texture, lit only by the light. **3D hands done 16 Nov 2026**: the WebXR generic hand models (MIT, 190 KB the pair), posed in code as cupped palms and lit by one lamp in the charge colour. **Restyled the same day at the owner's request: anime cel shading instead of realistic skin** (three flat bands with a near-black shadow, an ink outline, a crisp rim of the light's colour on the lit edges, and a fade into the page's background so the wrists are never seen). This replaces the "real skin texture" target. **Reworked 26 Nov 2026 at the owner's request** (darker; the cut-off at the wrists showed): the model is now VRoid's CC0 base figure cut down to both arms (`scripts/extract-arms.ts`, 48 KB gzipped), posed in code with the palms cupped side by side and seen from above, so the arms run back into the dark instead of ending. The shading follows MMD: two flat tones from a hard ramp, a dark edge line of constant screen width, no rim, and the same fade into the page. **The light is a star-like point in the middle of the palms, with its own realistic shader** (reworked 27 Nov 2026 at the owner's request; the arms keep the toon one): a white-hot core, a glare falling off as 1/r², a soft glow and diffraction spikes, computed in high dynamic range, compressed so the core burns white while the glow keeps the era's colour, and added to the page as light adds. It twinkles: it dims and brightens on the 8 s breath with a faint quicker scintillation, and its lamp follows, so the palms dim and brighten with it. It is the hold's only feedback in hi-fi, by the owner's choice: it brightens on hover or focus, grows through the hold, throws embers while charging, and flares at each era, in each era's colour. The drawn light, hint ring, ripple and three-segment charge ring are hidden while the 3D shows and remain as the lo-fi fallback (and for reduced motion). The particle surge stays. |
| Particle surge | Prologue (P2) | 2D canvas streaks | Textured, depth-sorted particles in the shared WebGL context |
| Night sky and star map | Act I, Transition A (A-1, A-2) | **Built 10 Dec 2026 (R4) as a 2D canvas** behind both scenes: 2,210 stars at three depths, the band and dust baked into wrapping tiles, the prologue star's glare (ported from its shader) on the brightest stars, the map's stars and Sol, thin lines for routes and rings. Fallback: an SVG map with CSS dots | Realistic: thousands of points at three depths, the prologue star's glare on the brightest stars and Sol, thin lines for routes and rings. Lo-fi fallback: a 2D canvas field and an SVG map |
| Hologram Earth and its windows | Transition A (A-3), Act II | **Built 10 Dec 2026 (R5) in the 2D cosmos canvas**: Natural Earth coastlines and a graticule, each drawn as a wide glow and a core with additive blending, a faint far side, scanlines, city lights, a glitch at most once per 9.5 s; DOM windows on leader lines; the 2028 arch. Transition A's planet now has the same continents. Fallback: a still SVG globe built from the same data | A sphere with a line shader (latitudes, longitudes, coastlines), additive glow and scanlines; DOM windows on projected leader lines. Lo-fi fallback: an SVG globe |
| White-out and the noon sun | Transition B (B-1, B-2) | **Built 10 Dec 2026 (R5) in the 2D canvas**: the globe's lines whiten as it pushes in on Kuala Lumpur, a white bloom widens from the centre, then contracts into the sun (the prologue star's glare, ported) | An exposure ramp in the hologram shader; the sun drawn with the prologue star's shader |
| Kuala Lumpur, the campus and the room | Transition B (B-3, B-4), Act III | **Built 11 Dec 2026 (R6) in toon-shaded 3D**, every object from shapes in code (no CC0 models): two flat tones and dark edge lines, the campus about five floors below, the near city as blocks, the twin towers beside the sun, a flat skyline strip, a swaying curtain, dust and a star-map screensaver. **The furniture and objects became our own Blender models on 12 Dec 2026**, with cast shadows from the noon light. Fallbacks: the plain shapes, if the models do not load; the still SVG drawn from the same data, and R5's painted 2D stand-in for Transition B | The board's photos as small textures once you have them; soft light through the window |
| CRT bulge and scanline | Transition C, Act IV | Rounded black surround, vignette and CSS scanlines; **in Transition C since 11 Dec 2026 (R6)**, arriving scaled up and settling, with one green scanline rolling down | Real barrel distortion of the picture (shader), glass reflection, rolling scanline glow |
| CRT power-on | Transition C (C-2) | **Built 11 Dec 2026 (R6)** as power loss in reverse: a dot at 700 vh, a glowing line, the picture opening from it | A rendered dot, line and picture with phosphor afterglow |
| Grid horizon and data highways | Transition C (C-3), Act IV (IV-1) | A canvas grid in perspective with gradient lines and packets | Rendered neon grid with glow, a horizon sun or skyline, light streaks along the highways |
| Cartridge rack | Act IV (IV-1, IV-2) | **Built 12 Dec 2026 as pictures rendered from our own Blender models**: the cartridge (moulded plastic, gold contacts, an amber label), the rack's bay and the deck. Each cartridge leaves its bay, goes down into the deck's slot as its window opens, and goes back as it closes; the deck's lamp lights while one is in. Labels and numbers stay real text. Fallback: an amber patch under each label | Done. Not printed on the labels: their text, which is the page's own |
| Bevelled windows | Act IV (IV-2 to IV-7) | CSS bevels, a checkerboard dither border | Pixel-accurate 1999 window chrome as bitmaps, with true dithering |
| Console glow and flicker | Act IV (IV-4, IV-5) | CSS text-shadow and an overlay | Phosphor persistence and bloom on the terminal text |
| Timeline gauge skins | Everywhere (right edge) | **Built 12 Dec 2026 (R8) in DOM and CSS**: the star chart's hairline, ticks and star; the segmented neon bar with its glitching readout; the plain hairline and dot on a white card, with today's date; the pixel scrollbar. Each morphs into the next inside its transition, both ways | Rendered skins for each era with true morphs between them |

Removed with the restructure (27 Nov 2026), and so dropped from this register: the constellation loading screen; v2's Act I glass entities (ambient light, glass cards, HUD ring, decay artefacts); the glass shatter and the phosphor dots; the pipes, steam, gears and flywheel (the flywheel and pinion were done in live three.js on 15 Nov 2026), engine wall, valve wheels, dial gauges, steam tooltip, architecture plate (its content moves to Act IV's architecture tab), rust, steam vents, relief valve and throttle lever; the rust-to-gold dissolve and the gears-to-astrolabe morph; the 1350 night sky, parchment, transmutation circle, embers and wax seal.

### M6 · Continuity and performance (4–6 days)

The timeline gauge's four skins and its morphs, preloading and unloading, a full-descent performance trace, the colophon and credits.

- [ ] A full descent records no frame over 33 ms on the reference laptop. To check: show the scroll markers (`` ` ``), press P, scroll the whole descent, press P again. A scripted pass on 7 Nov 2026 (2,200 steps, script, style and layout only, on the development machine) measured a worst step of 7.2 ms and a 95th percentile of 2.4 ms; the paint side still needs this real trace.
  - **Measured 12 Nov 2026 (first run):** 1,008 frames, worst 173.5 ms (power loss), p95 53.4 ms, 49 fps, 100 frames over 33 ms. Cause found: paint, not script. Fixed that day: the 1999 grid moved from a 7,200 px CSS 3D plane to a canvas, the CRT shadows and steam layers shrunk, canvas sizes cut.
  - **Measured 15 Nov 2026 (after those fixes):** 710 frames, worst 106.6 ms (shatter), p95 40.0 ms, 54 fps, 54 frames over 33 ms. By scene (frames · p95 · worst · over): power loss 39 · 80.0 · 80.0 · 16; Act II 111 · 40.0 · 66.8 · 13; Act IV 216 · 26.7 · 53.4 · 8; shatter 30 · 66.7 · 106.6 · 7; Act I 134 · 26.7 · 66.7 · 4; rust to gold 65 · 26.8 · 66.8 · 3; Act III 115 · 26.7 · 53.4 · 3. Better, but still failing: the 1999 scenes (shatter, Act II, power loss) remain the worst.
  - **Deferred (15 Nov 2026):** further optimisation waits; the hi-fi art pass starts first. The budget still applies to everything the art pass adds, so this check must pass before launch.
  - **Measured 12 Dec 2026 (R8, `npm run trace`):** 1080p at 60 Hz, 45 s down and 45 s up, headless Chromium on the development machine. On its integrated Intel graphics: 5,407 frames, 59 fps, p95 16.8 ms, worst 149.9 ms, **40 frames over 33 ms** (71 before R8; repeat runs gave 36 and 43); an empty page on the same chip gave 8. On its RTX 5070 Ti: 60 fps, worst 33.4 ms, 4 frames over, each a single missed refresh. **Not passed:** the reference laptop has not been measured, and the integrated chip still fails.
  - **Measured again 12 Dec 2026, with the Blender models:** integrated Intel graphics 34 frames over 33 ms of 5,412 (runs while building gave 36 to 39), worst 316.6 ms, the one long stall R8 describes; 43 from a cold start and 49 at half processor speed; RTX 5070 Ti 3 over, worst 33.4 ms. The models add 224 KB to what the prologue loads once the page is idle; the load event is as before.
- [x] Every third-party asset is credited with its licence: `/colophon`, generated from `src/content/colophon.yaml`, with font names, licences and copyright lines read from the installed packages; a test fails if a font is installed but not credited. Since R8 the full licence texts of the fonts and three.js are served at `/licences.txt`, read from the installed packages, because the build strips the notices from the scripts.
- Loading follows rule 6 of the scroll engine: a scene goes live (its fonts load) one scene ahead and dormant (not rendered, canvases released) two or more scenes away.

### R · Restructure (version 3, decided 27 Nov 2026, settled 6–7 Dec 2026)

**The descent becomes 2999 → 2099 → Now → 1999. It reuses the prologue, the scroll engine, the 3D stage, the 1999 act, Shatter's CRT stage, the contact Worker and the resume pipeline; 1888, 1350 and three transitions are removed (kept in git history at `0081b2d`).** Planned on 7 Dec 2026: about 31–47 focused days, or roughly 10–16 weeks at three focused days a week.

**Order:** the content first, then a grey box of the whole new descent, then the acts in scroll order. Each act is built in two layers: the DOM layer first (content, keyboard, reduced motion, the lo-fi fallback), then the 3D layer. `npm run verify` stays green at the end of every phase, and each phase lands on its own branch (`phase/R2` and so on) for you to commit. Working with a coding agent: one phase at a time, with this spec, the phase's storyboard frames and its gate.

**Blender models come after the last phase (decided 12 Dec 2026).** The hi-fi objects for the room and the cartridges are modelled in Blender instead of downloaded, and swapped in once R8 is done; until then every act keeps its current art. The reference-laptop check of R6 waits for that swap. **Built the same day: see Models, after R8.** The laptop check is now due.

**What carries over:**

| Area | Kept as it is | Kept, but moved or reshaped | Removed |
| --- | --- | --- | --- |
| Prologue | The arms, the star, the particle surge, the charging (`hands3d`, `spark3d`, `anime-skin`, `arm-pose`, `palms`, `particles`) | Moves from `scenes/act-2099/` to `scenes/prologue/`; the charge steps become 2099, Now, 1999 | The loading screen: `TimeMachineLoading.astro`, `signs.ts`, `MIN_LOADING_MS` |
| Engine | The master timeline, `stage3d`, `three-kit`, the frame recorder, scroll markers, `keys`, `navigation`, stacked mode | The registry's scenes and ranges, deep links, Home and End, the gauge's years | — |
| Acts | v2's 1999 act: grid, cartridges, windows, CLI, console | Becomes Act IV at 750–1,100 vh: six cartridges, the ARCH tab, the mail window | v2's 2099 glass act, the 1888 act, the 1350 act |
| Transitions | Shatter's CRT curvature and scanline, power loss's collapse | Both move into the new Boot transition | Shatter's shards and Voronoi cracks, power loss's pipes, rust to gold |
| Contact | `worker/`, the form's client code, Turnstile | From the 1350 portal into the 1999 mail window | The transmutation circle |
| Content | Projects, publications, architecture, colophon, philosophy | Eras, profile, education and skills reshaped; new experience, next and photos records | The identity cards |
| Fonts | Inter, Space Grotesk, JetBrains Mono, VT323, Pixelify Sans, Noto Sans | Chakra Petch added for Act II (R5) | Playfair Display SC, Old Standard TT, Special Elite, Cinzel, EB Garamond, UnifrakturMaguntia |

#### R1 · Storyboard v2 and this spec (27 Nov–7 Dec 2026, done)

Finished on 7 Dec 2026, when planning the build began; still open: the photos (placeholders), the philosophy text and the origin note (TBD).

#### R2 · Content and data (2–3 days)

Built on 7 Dec 2026 on `phase/R2`. The eras record moved to R3: the time machine, the gauge and the registry read it, so it changes with them.

- `profile.yaml`: display name ccy, the new headline and pitch, home (Johor) and where you studied (Kuala Lumpur); `cards`, `availability` and `targetRoles` give way to the identity fields.
- `education.yaml`: Bachelor of Computer Science (Honours), Oct 2022 – Dec 2026.
- New `experience.yaml`: BizPal by Simplify, Full Stack Developer, Sep 2026 – present, Johor, three bullets. It feeds the resume's Experience section and `resume.json`'s `work`.
- New `next.yaml`: Act II's windows (Now, Next, Focus, Research, Languages), each with a place (name, latitude, longitude), and the 2028 path between Johor and the campus.
- `skills.yaml`: sectors and tools with tier, evidence (projects or work), first used and `landmark`; React, PostgreSQL and AWS added with BizPal as their evidence.
- New `photos.yaml`: the board's photos (image, caption, story), placeholders for now; philosophy and the origin note stay placeholders.
- `/resume` keeps to one page with the Experience entry by using the spec's lower bounds: 10 pt text, 15 mm margins.
- **No placeholder reaches production.** In a production build, an object, card or photo whose content is still a placeholder is not shown (its ring is hidden); development builds show the placeholder. The existing placeholder test covers the new records.
- Gate: every schema validates; `/resume`, `resume.json` and the static page show the new profile, education and BizPal entry; verify passes.

#### R3 · Grey box of the new descent (3–5 days)

Built on 7 Dec 2026 on `phase/R3`. Differences from the plan below:

- Shatter's CRT stage and power loss's collapse live in git history (commit 9069c29, `src/scenes/t-shatter/` and `src/scenes/t-power-loss/`), not as files; R6 restored what it needed from there (11 Dec 2026), rebuilt in `src/scenes/t-boot/`.
- The travel's timings: the arms fade for 400 ms, the black comes up for 300 ms before the cut, the quote shows for at least 1.5 s (longer while the destination loads), the overlay fades for 300 ms, and the self-scroll takes 3 s. Any input during the quote hands the page back at the cut; any scroll, touch or key during the self-scroll stops it there.
- The gauge's interim skins: the laser reticle, tinted with each era's accent, for 2999, 2099 and Now, and the pixel scrollbar for 1999; it morphs only through the boot.
- Two R7 items came forward, because removing 1350 took the contact portal with it: Act IV already shows all six cartridges, and the mail form now sits in a plain 1999 window at the end of Act IV. R7 still restyles it as a mail client and adds the modem status line.
- The grey boxes share `src/scenes/greybox.css`; each art pass replaces its own act's.

- `registry.ts`: the seven scenes at their new ranges, with their beats, rest points and anchors from the scroll map; `SceneId` and `EraId` updated.
- `eras.yaml` (moved here from R2): the four eras (2999, 2099, Now, 1999) with titles, dreams, anchors (`#stars`, `#earth`, `#room`, `#works`), charge colours and the chosen quotes; `sign` leaves the schema.
- `descent.astro` and the act components: `Act2999`, `Act2099` (new), `ActNow`, `Act1999` (moved), and `TransitionContraction`, `TransitionNoon`, `TransitionBoot`, each with grey boxes for its beats.
- Remove the 1888 and 1350 acts and the three transitions with their CSS, components (`Gear`, `Steam`, `TransitionShatter`, `TransitionPowerLoss`, `TransitionRustToGold`, `Act1888`, `Act1350`, `TimeMachineLoading`), tests (`act-1888`, `gear`, `pipes`, `train`, `rust-to-gold`, `shards`, `voronoi`), fonts and colophon entries. Shatter's CRT stage and power loss's collapse are kept aside for the Boot transition.
- The prologue moves into `scenes/prologue/`; Act I (`act-2999`) owns it, as v2's Act I did.
- The travel replaces the loading screen: release, the light alone, the match cut to the destination transition's light (about 190, 440 and 700 vh), the quote, the self-scroll to the act's first rest; any scroll or key interrupts it, Escape before the cut returns to the prologue, keys 2–4 start it, reduced motion crossfades. The travel's targets and timings are pure functions with unit tests.
- Home and End jump to 2999 and 1999; the deep links `#stars`, `#earth`, `#room`, `#works` and `#contact`; the gauge's four years with one interim skin.
- Stacked mode (reduced motion) and the static mobile page follow the new order; the scroll-map, gauge, navigation, frame-recorder, time-machine and build-output tests are updated.
- Gate (as M1's): the whole new descent scrolls both ways as labelled boxes, the travel lands on every act, and any pacing change goes back into the scroll map.

#### R4 · Act I · The Stellar Frontier and Transition A (6–9 days)

Built on 10 Dec 2026 on `phase/R4`. Differences from the plan below:

- **The cosmos is a 2D canvas, not the shared three.js canvas.** One canvas (`Cosmos.astro`, `src/scenes/cosmos/`) sits behind Act I and Transition A, whose layers are see-through in the descent, so the hand-over at 150 vh cannot be seen and nothing competes with the prologue's arms for the one WebGL context. The prologue star's shader is ported to plain arithmetic (`glare.ts`) and baked into sprites added in linear light, for Sol, the map's stars and about 90 bright sky stars that twinkle on the 8 s breath; the far and middle depths are baked into tiles that wrap as they drift. It costs under 0.2 ms of script a frame and 10 KB gzipped, and bakes its sprites while the page is idle. The same renderer is the lo-fi version, so there is no separate 2D field; where a 2D canvas cannot run, the SVG map and a CSS light show.
- Every timing is one pure function (`cosmos/views.ts`), tested against the frames: Sol crossfades in where the held star was over 0–14 vh, rises above the greeting by 36 and settles at the centre over 64–84; the map tilts flat from 72° over 76–100 (rings 80–96, routes 86–100, labels 92–100); it pulls out to 0.62 of its size over 120–180 while its systems wink out from the rim over 150–180; Sol is alone at the centre from 180 to 210; the dive runs 210–240 and the scan 240–250.
- Star positions: `starmap.ts`, an FNV-1a hash of the tool's id with salt 482, which keeps today's 27 stars at least 0.12 map units apart; the tests check that adding a tool moves no other star.
- The DOM map: each star is a button placed from build-time `data-u` and `data-v`; one Tab stop per sector, arrows, Home and End within it; hover (after 120 ms), click, tap or Enter opens a landmark's card, which stays open for 240 ms while the pointer crosses onto it; Escape, a click elsewhere or focus leaving closes it. On the stacked page it is a still map (SVG rings and routes, CSS dots) from 720 px wide, and a list with every card open below that and without scripts.
- The greeting resolves word by word (55 ms apart, 700 ms each) the first time it shows; with reduced motion it is simply there.
- **The third planet is a stand-in until R5:** ocean, banded cloud, polar ice, a terminator and a sun glint, with no invented continents; below the scan line the hologram is a magenta graticule. Both stand where Act II's globe will (`globeFrame`: the screen's centre, radius 0.3 of the shorter side), and R5's globe must match them.
- A card shows "first used" only once `firstUsed` is set in `skills.yaml`; none is yet.
- Not verified yet: 60 fps at full speed. The browser pane runs as a throttled background page, so check on the reference laptop before the gate.

- DOM layer: the greeting; every tool star a focusable button in sector order; name tags and landmark cards; Tab and arrow-key navigation; a still map for reduced motion; a 2D canvas fallback.
- Star positions: a pure function of a tool's sector and a hash of its id, unit-tested so that adding a tool moves no other star.
- 3D layer: the night sky (three.js points at three depths, the drift, the twinkle shared with the prologue's star), the star rising out of the palms into Sol, the tilt into the map, routes and rings.
- Transition A: the rings fading from the rim, Sol alone, the dive past the orbits, the scan into the hologram (a shader mask).
- Gate: M3–M5's gate (frames match, 60 fps both ways, within the size budget, readable at rest, keyboard and reduced motion complete, no flashing).

#### R5 · Act II · The Neon Atlas and Transition B (6–9 days)

Built on 10 Dec 2026 on `phase/R5`. Differences from the plan below:

- **The globe is drawn in the 2D cosmos canvas, not three.js**, as R4's sky is (`cosmos/hologram.ts`), so Act I, Transition A, Act II and Transition B share one canvas and no hand-over can be seen. The line shader becomes each line drawn twice (a wide faint glow, then the core) with additive blending, split at the limb into a near side and a faint far side, whitening as the exposure rises; scanlines every 3 px and a band drifting every 7 s; city lights scattered from 73 cities with a fixed seed. It costs about 0.3 ms of script a frame at 1440 × 900.
- **Coastlines:** Natural Earth 1:110m land (public domain), kept in `vendor/natural-earth/` with its SHA-256. `npm run atlas` reads it as untrusted data (only polygons, finite coordinates in range), simplifies it (Douglas–Peucker at 0.1°) and packs it as delta-encoded tenths of a degree into `src/data/atlas.json`: 128 rings, 3,959 points, 7.9 KB gzipped, loaded while the page is idle. The land rings double as the coastlines, without the edges where land is cut at 180° and at the South Pole, so the separate coastline file was not kept. Transition A's planet now has real continents from the same rings.
- **Motion** (`cosmos/globe.ts`, pure and tested): the globe arrives as the scan left it, with Southeast Asia turning into view; the idle spin (one turn in 40 s) runs only at the earth beat, the scroll adds a turn, and every hand-over is continuous. **Because every anchor is in Malaysia, at the windows' rest the globe sways ±0.1 rad about Malaysia over 26 s instead of spinning it away**, so the windows stay readable; it levels on Kuala Lumpur, dead centre, by 400 vh.
- **The windows** (`act-2099/windows.ts`, rules in `layout.ts`): each unfolds in order once its anchor faces the viewer and folds with some slack; leader lines run from the anchor through a knee and level into the window's inner edge, redrawn every frame. Hovering a window or the globe, or focusing a window, holds the spin (a 400 ms ease to a stop, resuming 1 s later); the window comes forward and opens a drawer (what it builds on, linked, and its place and coordinates) while the others dim. Escape collapses it and keeps focus on the window; Tab into its drawer opens it again. The anchors are not separate hover targets: the globe's hit area holds the spin instead.
- **The 2028 path is an arch drawn on the screen** (a curve from Johor up to the campus, leaning upward, with a spark travelling along it). A lift off the globe would point at the viewer while Malaysia faces them, and so it would not show. The year rides the top of the arch.
- The HUD: corner brackets, the act title (2099 · THE NEON ATLAS; the separate title tag was dropped as a duplicate), the coordinates of the point the globe faces, a signal readout on the 6 s breath. The glitch comes once every 9.5 s for 0.14 s (one band of the coast shifted, in the other colour), never while the globe brightens.
- The Research window stays out of production until the paper's title is confirmed.
- **Stacked page, reduced motion and fallback:** a still SVG globe (`/art/neon-atlas.svg`, built at build time from the same data, 9.8 KB gzipped) facing Kuala Lumpur, with the anchors and the arch, and every window open with its drawer; the path is written out as text.
- **Transition B** (`cosmos/noon.ts`, the same canvas): the globe pushes in on Kuala Lumpur over 402–430 while its lines whiten; a white bloom widens from the centre over 410–430, leaving the dark dark until it arrives, and covers the screen at 430. It contracts into the sun (the prologue star's glare) by 440, the light in the middle of the screen. The camera pulls back over 460–497 through a window onto a noon city painted flat (a hazy skyline, the twin towers, the campus) into the stand-in room: a wall, the frame, a curtain sliding in over 468–490 and the desk's edge, dimming to Act III's grey box over 494–500. Frames from 430 on hold still, so they are drawn once.
- Size: Act II adds about 37 KB gzipped (two WOFF2 font files of 10 KB each, the 8 KB atlas, 6.7 KB more of canvas code and 2 KB for the windows), well within the 600 KB per scene.
- Not verified yet: 60 fps at full speed, both ways. The browser pane runs throttled, so check this on the reference laptop before the gate.

- Coastlines: a low-resolution public-domain data set (Natural Earth, 1:110m), simplified at build time into line segments and credited in the colophon. Downloading it needs your OK.
- The hologram globe: a line shader with additive glow and scanlines, a glitch at most once per 8 s; DOM windows on leader lines projected from latitude and longitude; the 2028 path; the spin, and hover or focus to stop it. Reduced motion: a still globe with every window open.
- Transition B: the exposure ramp to white (scrubbed), the sun (the prologue star's shader), the camera pulling back through the window into the room. It shares R6's room, so it uses a stand-in room until R6 lands.
- Gate: as R4.

#### R6 · Act III · The Spatial Continuum and Transition C (7–10 days)

Built on 11 Dec 2026 on `phase/R6`. Differences from the plan below:

- **Everything in the room is built from shapes in code, the PC, the monitor and the bed included; no CC0 models were downloaded.** Two flat tones hide a model's detail anyway, and one description of the room (`room/model.ts`: boxes and upright prisms in metres) now drives both the 3D room and the still drawing, so the two cannot drift apart. CC0 models can still replace those three later, each with your OK.
- **Toon shading as on the arms:** a face is lit when it turns toward the sun, and its shadow tone is the lit tone × 0.76 in linear light; dark edge lines (#3b3026, 1.5 CSS px) come from a back-face hull pushed out in screen space. The room is one mesh plus one mesh of lines; only moving things are separate: the curtain sways on a 9 s cycle, dust drifts, and the monitor shows a screensaver (a small star map turning once a minute).
- **Outside:** the campus as low blocks with rows of windows and trees, about five floors below; the near city as blocks; the twin towers (stepped, eight-sided, with spires and the skybridge) beside the sun; the far skyline a flat toon strip; the sky a gradient backdrop. No logos, crests or text anywhere in the room.
- **The camera** (`room/camera.ts`, pure and tested) follows one path keyed by vh. It takes over from Transition B's 2D sun at 446–454, with the sun exactly where and as big as the 2D drew it. It backs out through the window's lower-left pane over 458–497, still facing the sun, then turns down into the room as it widens. It rests on the room (520), the desk (560) and the wall (600), turns to the PC by 645 and pushes into the monitor by 688.
- **The objects:** an amber ring on each object (the campus through the window, the notebook, the printed resume, the student card on its lanyard, the phone, the PC, each photo on the board, the bookshelf), placed every frame from its 3D anchor and shown only near a rest. Hovering or focusing a ring shows its label, then its card after 300 ms, and dims the room round it; a click or Enter pins the card; Escape closes it and keeps focus on the ring; Tab walks the rings in reading order (the window, the desk from left to right, the wall). Cards are white, so text never sits on the room's tones.
- **What the cards hold:** the campus holds education; the notebook the About (the 7 Dec draft, now `about` in `profile.yaml`, still awaiting your read-through); the resume links to `/resume` and the PDF; the student card holds identity (headline, the identity facts, where you are from and studied, languages, the pitch); the phone the obfuscated email (GitHub and LinkedIn once set); the PC the lab, linking the quantization benchmark's and CGNAT self-hosting's cartridges; the bookshelf the philosophy. A photo shows only once it has an image and a story, so none show in production yet; their slots on the board show placeholder tints. The board itself is not an object.
- **The still drawing** (`/art/room.svg`, built at build time from the same data, 52 KB, 11 KB gzipped) is the room for the stacked page and reduced motion, with every card open beneath it. Where WebGL fails in the descent, the 2D stand-in plays Transition B, Act III shows the still with its rings placed from the rest view, and Transition C zooms the still into the monitor. The dev server's `?no3d` turns 3D off to check this path (not in production builds).
- **Transition C** (`t-boot/`): the 3D push into the monitor; the screensaver fades and the glass goes black over 686–690; the CRT surround (Act IV's own) arrives bulging and settles; the power-on plays power loss in reverse: a dot at 700 (the light), a line, then the picture opening from it; the boot text types with the scroll over 712–735; one green scanline rolls down and the grid horizon draws in, matching Act IV's first frame. The engine's crossfade through black at 750 is replaced for this one hand-over (`seamless` in the registry): the boot layer holds while Act IV fades in over it.
- **Size:** about 10 KB of script gzipped (the room's driver, model and camera 6.1 KB, its three.js builder 2.3 KB, Act III's objects and the boot scene), on top of three.js, which the prologue already loads. The still drawing loads only where it shows.
- **Cost:** the room renders in 1.2 ms (median), 1.7 ms (p95) and 4 ms (worst) a frame, script and GPU together, at 1168 × 1249 px.
- **Not verified yet: 60 fps at full speed, both ways.** In the browser pane the descent's frames stall for about a second every few frames, also with 3D off and in Act I, so the stall is not the room's; and the pane throttles hidden or idle pages, so its frame intervals cannot be trusted. Check on the reference laptop (P in the descent) before the gate.

The plan:

- The room in toon-shaded 3D: walls, desk, shelves, books and the photo board built from simple shapes in code; CC0 models for the PC, the monitor and the bed (each download needs your OK, each is credited); the arms' toon materials and edge lines; the campus and the near city as low-poly blocks, the far skyline as a toon backdrop; noon light.
- The objects: DOM hotspots projected from their 3D positions, and their cards (identity, education, about, origin and the photos, the lab, philosophy, contact links, resume); a sensible Tab order; a still render for reduced motion.
- The photos: small textures, placeholders until you find them.
- Transition C: the camera push into the monitor, the CRT bulge and scanline (from Shatter), the power-on (power loss's collapse in reverse), the boot text typing with the scroll, the grid drawing in.
- Gate: as R4.

#### R7 · Act IV · The Silicon Mirage (3–5 days)

Built on 12 Dec 2026 on `phase/R7`. The six cartridges and a plain mail form were already there (R3), so this phase added the rest. Differences from the plan below:

- **The ARCH tab shows only where `architecture.yaml` has a record, which today is the quantization benchmark (cartridge 02).** Its window has two tabs, INFO and ARCH, and keeps its size when they change. The flowchart is an ordered list drawn as boxes, arrows and bracketed notes; a stage's note that still has a gap stays off production pages, and the stage stays.
- **The console:** `arch 0N` prints the same stages as text and says which cartridges have a drawing when the one asked for has none; `mail` answers, then follows a real link to the mail window. The suggested commands come from the data, so a chip never leads to an empty answer. `help` now counts the real number of cartridges (it said four).
- **The last window (1,046–1,062 vh):** as the console closes, a small `mail.exe` window opens and its bar fills with the scroll, in twelve blocks; the mail window opens as it shuts. Only the descent plays it.
- **The mail window:** To (the obfuscated address), From (name), Reply to (email), Subject (optional) and Message, then Send and a status bar. The status bar has two cells: the modem, which is for the eye only, and a plain status line, which screen readers hear. On send the modem plays DIALLING, RINGING, HANDSHAKE and CONNECTED in two seconds, then the line reads MESSAGE SENT. A failed send stops it at once: NO CARRIER, with the reason in plain words beside it. With reduced motion there is no handshake and no blinking. The resume, GitHub and LinkedIn sit under the window.
- **The Worker** takes the subject (optional, 120 characters, one line). The email's subject is the visitor's, or "Message from" and their name. Names and subjects in other languages now arrive readable: long ones are split into short encoded words, and an encoded name no longer sits inside quotes, where mail apps do not decode it.
- **Fixed on the way:** the console's Skip did nothing in the stacked layout, because the mail window was not marked as a stop.
- **Checked:** the test message went through the Worker in development (the production build on `wrangler dev`, Cloudflare's test keys, sending simulated) and the email it produced parsed cleanly, with a Chinese name intact. The whole act plays the same in both directions; a scroll step costs 0.2 ms at p95 and 2.1 ms at worst in script and layout.
- **Not verified yet: 60 fps at full speed**, as for R6: it needs the reference laptop.

The plan:

- Every project a cartridge (six); the ARCH tab drawing `architecture.yaml` as a 1999 flowchart; the CLI's `arch` and `mail` commands; the last window opening the mail window.
- The mail window: the contact form moved from the 1350 portal (same Worker, Turnstile and validation), the modem-handshake status line, and the resume and links beneath it.
- Gate: as R4, plus a test message through the Worker in development.

#### R8 · Gauge skins, continuity and performance (4–6 days)

Built on 12 Dec 2026 on `phase/R8`. The frame budget is the one item not met. What was built, and where it differs from the plan below:

- **The gauge has its four skins and three morphs**, following the table in the scroll engine section. The ticks go out from the bottom up over 150–180 vh; the segments come in over 240–250 as the HUD arrives, and white out over 404–428 with the screen; the white card and hairline come in with the daylight over 424–442; from 682 the card fades as the monitor goes dark, the line bulges and, at 698–706, becomes the pixel scrollbar. Type, colours and the focus ring change at 245, 430 and 687 vh. The Now skin gained a white card, because its labels could not be read over the room. The readout's digits sit on reels that slide, so counting down paints nothing new.
- **Continuity:** one WebGL canvas is handed from the prologue to the room and back; the star map, the Earth and the sun share the 2D canvas. The room's code and shaders are prepared while the visitor rests on the prologue (see rule 6). The later scenes' slow first paints are rehearsed there too, all but invisibly and only while nobody is scrolling.
- **What made frames slow**, all found with `npm run trace` (new): shaders compiled at first use (30–450 ms each, now rehearsed); polygon `clip-path` edges and clip wipes (now masks, shutters and scaling); text, lines and glows repainted every frame (now drawn in the canvases, or painted once and moved). Painted tiles in one descent fell from 6,677 to 435.
- **What is left:** on the integrated Intel chip about 40 of 5,400 frames still pass 33 ms, nearly all 33–83 ms, with one of 100–350 ms in most runs, usually near 11 vh, where the prologue's 3D stops and starts. No script runs in them: the graphics driver is waiting, mostly where something new comes on screen, and Act IV, with its windows, has the most. From a cold start it is 46 frames, and with the processor at half speed 54. The fast card has 4. The numbers are under M6.
- **Act IV's windows** open and close by unfolding in four steps instead of a wipe, and the mail form's bot check loads when a field is first focused, not when the form comes into view: its frame stalled the end of the descent, and visitors who only pass by are no longer checked at all.
- **Fixed on the way:** the 1999 data packets left their highways near the bottom edge; two missing spaces in the star map's and the atlas's captions.
- **The register, the colophon and the licences** are up to date; `/licences.txt` is new.
- **Size:** 277 KB compressed by the load event (budget 400 KB), then 282 KB while the prologue is on screen, most of it three.js (149 KB) and the arms (102 KB).
- **Checked:** every skin and morph, the focus ring in each skin, the stacked page at phone width and with reduced motion, and the bot check loading on focus. **Not verified yet:** the reference laptop, and the pause in a hidden tab, which rests on the browser's own rule that hidden pages get no animation frames.

The plan:

- The 2999, 2099 and Now gauge skins, and the morphs between all four.
- Preloading and unloading for the new scenes; the one shared canvas handed between the prologue, Act I, Transition A, Act II, Transition B and the room.
- The full-descent frame trace: M6's budget, failing since 15 Nov 2026, must pass. The art register, the colophon and the licences brought up to date.
- Then M7, as written below.

#### Models · Our own models in Blender (after R8)

Built on 12 Dec 2026 on `phase/models`. The prologue's arms keep their model.

- **The room: sixteen models** (desk, monitor, PC, keyboard, mouse, notebook and pen, resume, phone, mug, student card and lanyard, photo board, pins, bookshelf and books, curtain, rod, bed), written as a Blender script (`scripts/models/room.py`) in the room's own coordinates, so they can always be rebuilt or changed: `npm run models:room`. They stand where the plain shapes stood, which a test holds them to, and keep the toon look: two flat tones, dark edge lines, no textures. The mouse is the one new object.
- **New to the room: cast shadows.** The noon light never moves, so the shadows on the desk, the floor and the back wall are worked out when the models are packed, as flat shapes in the surface's own shadow tone. They cost nothing to light.
- **What the browser gets** is two meshes and their two edge lines, with the faces the camera's fixed path can never see left out: 25,244 triangles, 224 KB. The file is gzipped by the packing script, because a host may serve models uncompressed. If it cannot load, the plain shapes show instead; phones, reduced motion and devices without WebGL keep the still drawing.
- **The curtain's edge line is its outline only.** Its folds hide one another edge-on, where a line broke up, so the two tones draw them.
- **The cartridges are pictures, not live 3D**, because Act IV has no frames to spare: a cartridge, a bay and a deck rendered in Blender (`scripts/models/cartridges.py`, `npm run models:cartridges`), 28 KB for all three, loaded one scene ahead. Moving one costs a single transform.
- **The insert motion** follows the scroll in both directions, in steps like the act's windows: out of its bay, down to the deck, into the slot, and only then does its window open. It goes back as the window closes, passing the next one on its way. The rack is much taller, about 60% of a 1080p screen, and shrinks on short ones.
- **Checked:** the room at its five camera set-ups, the rack at five screen sizes from 1024 × 768 to 2560 × 1300, keyboard focus on a cartridge, the stacked page on a phone, with reduced motion and without JavaScript, and the room with its models blocked. Label text on the amber reads at 12:1.
- **Frames:** no slower than before the swap (under M6). A first version did cost about three more slow frames in Act IV, where the rack faded in and out, so it now slides in and out in steps instead of powering down, and is out of the keyboard's reach while it is away. **Not verified:** the reference laptop, for this and for R6.

### M7 · QA and launch (2–3 days)

Cross-browser pass, screen-reader and keyboard pass, final proofreading, then the descent replaces the static page on desktop.

**Started 12 Dec 2026 on `phase/models`, on the first draft of the art.** The owner plans to take the art further with Gemini in Google Antigravity, so the checks that depend on the art run again after that, and the launch itself waits for it.

- **Keyboard and screen-reader structure.** Every rest point walked by keyboard, and its accessibility tree read, in Chromium. Fixed: windows, cards and objects of scenes that had left the screen could still be tabbed to and read; four rest points could not be reached with a screen reader (the gauge's arrows now exist in every era, and each arrival is announced); the greeting was read word by word; the gauge covered the PC's marker on a 1,024 px window.
- **Browsers and sizes.** Chromium, and the real Chrome 158 and Edge 159, from 960 × 540 to 3,440 × 1,300, and forced colours. Fixed: words and windows that collided in short or narrow windows. A window under 560 px tall now gets the stacked page.
- **Proofreading.** Every page read. Fixed: cartridges 05 and 06 linked to case studies that have no page; straight quotes in this site's title; the case study's draft still described 1888 and 1350.
- **Loading on slow 4G** (1.6 Mbps, 150 ms): `/` shows its largest element at 0.5 s; `/descent` at 4.8 s, from a local server that does not compress, so a host should do better. Layout shift 0.01 at most. Print layouts of the resume and a case study look right.
- **New:** browser tests (`npm run test:e2e`, 28, part of `npm run verify`), `/sitemap.xml`, a favicon, the sharing picture (`npm run card` cuts it from the built site), `npm run look` for before-and-after pictures, and the art handoff: `AGENTS.md` and `.agents/skills/change-art/`.
- **Frames:** 33, 38 and 40 frames over 33 ms on integrated Intel graphics, 4 on the RTX 5070 Ti: no change (see M6).

Still to do:

- [ ] Firefox and Safari's engine (WebKit): the browser tests already cover them once they are installed, which waits for the owner's OK.
- [ ] axe-core at every rest point (a new package: the owner's OK first). Until then `tests/e2e/helpers.ts` checks names, headings and landmarks.
- [ ] NVDA and VoiceOver, a real iPhone and Android phone, and the reference laptop (frames, and R6).
- [ ] After the art: sizes, contrast, frames and the sharing picture again.
- [ ] At launch: `/descent` replaces `/` on desktop, its `noindex` goes, and it joins the sitemap.
- [ ] **Gate: full launch.** Every item in the launch checklist is ticked.

## Testing and launch checklist

**Automated checks run on every push; a short manual pass runs before each era goes live and once more before launch.**

### Automated, on every push

**As of M7:** content, types, unit, end-to-end (Chromium only so far), parity and PDF checks run in `npm run verify`. Visual snapshots, axe-core, the contrast script, Lighthouse and lychee are not set up yet.

| Check | Tool | Fails the build when |
| --- | --- | --- |
| Content schema | Astro content collections | A field is missing, too long or the wrong type |
| Types and lint | `astro check`, ESLint, Stylelint | Any error |
| Unit tests | Vitest | Era state, lexicon completeness or URL parsing breaks |
| End-to-end | Playwright on Chromium, Firefox and WebKit | Rest points, keyboard paging, deep links, the gauge, the CLI, the contact form or the resume download fail |
| Visual snapshots | Playwright screenshots at every rest point (1280 and 1920 px) and of the static page (360 px) | A visual change has not been reviewed |
| Content parity | Playwright | A featured record is missing from the descent, the static page or the resume |
| Accessibility | axe-core at every rest point, in normal and reduced-motion modes | Any violation |
| Contrast | `check-contrast.ts` | Text below 4.5:1 or an interface part below 3:1 |
| Performance | Lighthouse CI and size checks | Any budget is exceeded |
| Links | lychee | A link is broken |
| PDF | `pdfinfo`, `pdffonts`, `pdftotext` | More than one page, fonts not embedded, headings out of order |

### Manual, before each era and before launch

- Real phones: an iPhone with Safari and an Android phone with Chrome.
- Screen readers: NVDA with Firefox on Windows, VoiceOver on iPhone.
- A keyboard-only run through every era.
- Reduced motion on, 200% zoom, and a throttled slow-4G connection.
- Print preview of a case study in each era.
- Read every sentence aloud once; it catches typos the eye skips.

### Launch checklist

- [ ] cccy.im serves over HTTPS and `www` redirects to it.
- [ ] The 404 page works, and phones get the static page.
- [ ] A test email to your domain address reaches your inbox.
- [ ] Web Analytics records a visit.
- [ ] The preview card looks right in LinkedIn's Post Inspector and in a messaging app.
- [ ] A test message through the contact window arrives, and Turnstile blocks a scripted submit.
- [ ] The sitemap is submitted to Google Search Console.
- [ ] `resume.pdf` downloads with your name in the filename, and the private PDF is nowhere on the site.
- [ ] The repository is public (if you choose), its README explains how to update content, and the secrets scan is clean.
- [ ] The link is on LinkedIn, your GitHub profile README, your email signature and the PDF itself.
- [ ] A launch post is written, with a short screen recording of the full descent from 2999 to 1999.

## Risks and mitigations

**The biggest risk is still scope: three transitions and four hand-built worlds is a lot of animation for one person.** The storyboard gate, the grey-box prototype and the early static page are the main defences.

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Scope: the descent never finishes | High | High | Storyboard and prototype gates; one act per milestone; static page live from M2; each transition has a simpler CSS/SVG version to fall back on |
| Recruiters open the link on a phone and see only the static page | High | High | Make the static page genuinely good, with a short screen recording of the descent embedded; note that the full experience is on desktop |
| Frame drops on ordinary laptops | High | Medium | Reference-laptop testing every milestone; one WebGL context; unload scenes; prefer transforms and opacity |
| Projects now sit at the end of the descent, and visitors may leave before them | Medium | High | The time machine reaches 1999 in one hold or with key 4; star and room cards link straight to cartridges; the gauge's 1999 link; rest points where everything is static and readable; skip-to-resume |
| Scroll-jacking feels sluggish or traps the user | Medium | Medium | Native scroll by default; no forced snapping; scrolling up always works; tested with trackpad, wheel and keyboard |
| Accessibility gaps in heavy scenes | Medium | Medium | Reduced-motion mode as a full version; real DOM text behind every scene; axe at every rest point |
| Contact form abuse | Low | High | Turnstile, server-side validation, rate limit, no storage |
| Asset licensing | Medium | Low | Original art; OFL or Apache fonts; MIT or similar libraries; a licence register |
| The restructure throws away built work (1888, 1350, three transitions, the 3D flywheel) | Certain | Medium | Reuse what carries over (prologue, scroll engine, gauge, 1999 act, CRT stage, contact Worker, resume); the removed work stays in git at `0081b2d` |
| The new 3D scenes (star map, globe, sun, the toon room) break a frame budget that already fails | High | High | One shared canvas; points and line shaders rather than heavy meshes; lo-fi fallbacks; M6's trace at every R milestone |

## Decisions

**Version 3's choices were settled on 6 Dec 2026, on top of version 2's (3–4 Nov 2026).**

| Topic | Decision |
| --- | --- |
| Display name | **ccy** on the site (full name Chong Chi Yang on `/resume` and the PDF); online handles cccy and Axious |
| Eras and names | 2999 The Stellar Frontier → 2099 The Neon Atlas → Now The Spatial Continuum → 1999 The Silicon Mirage (6 Dec 2026) |
| Landing | Time-machine prologue as built: a star held in cupped palms; hold to travel (1.5 s per era: 2099, Now, 1999), scroll to descend |
| Travel | No loading screen: a match cut on the light into the destination's incoming transition, then a self-scroll to its first rest point; quotes: Sagan (2099), Minkowski (Now), Barlow (1999) (6 Dec 2026) |
| Rendering | Realistic for the futuristic eras; toon-shaded 3D for the room and the city outside it; lo-fi CRT for 1999 (6 Dec 2026) |
| Skills | Act I's star map: one sector per skill group, one star per tool; landmark stars labelled, with cards; the rest show their names on hover; positions come from the data, so adding a tool adds a star (6 Dec 2026) |
| Identity and education | Objects in the room (Act III): the campus outside the window for education, a student card for identity, the origin note on the photo of home among a board of photos (6 Dec 2026) |
| Act II content | What comes next: Full Stack Developer at BizPal by Simplify (Johor, since Sep 2026), a PhD at Monash University Malaysia from early 2028 in deep learning or reservoir computing, focus, research, languages; no "Open to" window (6 Dec 2026) |
| Location | Home is Johor, where you now work; the room is in Kuala Lumpur, where you studied (6 Dec 2026) |
| Projects | Every project is a cartridge in Act IV, lab entries included (6 Dec 2026) |
| Charge colours | Iris → neon magenta → noon amber → phosphor (6 Dec 2026) |
| Contact | The 1999 mail window at the end of the descent, plus links, through the existing Worker with Turnstile (6 Dec 2026) |
| Mobile | Static page for v1; the time-machine mobile version stays a later idea |
| Storyboard tool | Figma |
| CLI | Free typing plus suggested-command chips |
| Smooth scroll | Native scrolling for now |
| Visual fidelity | Lo-fi first (vector, CSS, 2D canvas); a later art pass replaces existing entities with real textures and 3D renders where possible, keeping the lo-fi art as the fallback (5 Nov 2026) |
| WebGL | Live three.js for the hi-fi art pass (decided 15 Nov 2026): one shared canvas that the scene on screen claims, loaded only when a 3D scene is one scene away, with the lo-fi art kept as the fallback. Models that cannot be built in code (the arms) come from free-licence sources, credited in the colophon |
| Collaborators | Not named on the site; project windows link to the existing repository that credits both supervisors |

- [ ] **Still open:** the photos for the board (placeholders until they are found during development; a suggested set is in the content inventory); the philosophy text and the origin note (TBD); a read-through of the rewritten About (7 Dec 2026).

## Parked for later

**Music and a handful of extras wait until the full descent is live; the scene registry leaves room for them.**

### Background music

- Each era's registry entry has an `audio` slot, empty in v1.
- Muted by default, with one sound toggle on the dial; the choice is remembered.
- A track loads only after the visitor turns sound on: a seamless 30–90 s loop of about 1 MB (OGG or MP3).
- Switching eras crossfades the tracks (a Web Audio gain node per track, about 800 ms).
- Sources: make the 1999 chiptune yourself in BeepBox; ambient tracks for the star map and the hologram Earth in LMMS or BandLab, or licensed (CC0 from OpenGameArt, or CC BY from Incompetech with credit); a quiet room tone for Now. Every track goes into the licence register.

### Other extras

- Per-era interface sounds (a soft star chime, a hologram blip, a desk click, a CRT relay click), under the same rules as music.
- A real visitor counter and guestbook for 1999, on a Worker with D1 or KV. A guestbook needs moderation.
- Lab notes: short MDX write-ups of experiments.
- Bahasa Melayu and Chinese versions.
- A hidden fifth era (a green-on-black terminal) unlocked by an easter egg.
- An aggregate "which era do visitors choose" chart from cookie-free analytics events.

### Asset and licence register

Start this table in M1 and keep it current; the colophon page is generated from it. Confirm each licence on the font's Google Fonts page when you download it, and keep licence files next to self-hosted fonts.

| Asset | Era | Source | Licence | Credit or notice |
| --- | --- | --- | --- | --- |
| Inter, Space Grotesk, JetBrains Mono | Acts I–III (2999, 2099, Now) | Google Fonts | SIL OFL 1.1 | Keep the licence file |
| Chakra Petch | Act II · 2099 | Google Fonts, via `@fontsource/chakra-petch` 5.3.1 | SIL OFL 1.1 | Credited in the colophon; the licence ships in the package |
| Natural Earth 1:110m land | Act II, Transition A | naturalearthdata.com, vendored from the `nvkelso/natural-earth-vector` repository (`vendor/natural-earth/`, with its SHA-256) | Public domain | Credit optional; credited in the colophon |
| Pixelify Sans, VT323, Noto Sans | Act IV · 1999 | Google Fonts | SIL OFL 1.1 | Keep the licence file |
| VRoid base model (the arms) | Prologue | OpenGameArt | CC0 1.0 | Credit optional; credited in the colophon |
| Removed with 1888 and 1350 | — | — | — | Playfair Display SC, Old Standard TT, Special Elite, Cinzel, EB Garamond, UnifrakturMaguntia leave the register when their acts are removed |
| GSAP and ScrollTrigger | All | npm | GSAP's own standard licence (free, commercial use included) | Re-read the licence when installing |
| Sprites, icons, ornaments, gears | All | Original | Yours | — |

### Sources

- [Cloudflare acquires Astro](https://secure.businesswire.com/news/home/20260116386991/en/Cloudflare-Acquires-Astro-to-Accelerate-the-Future-of-High-Performance-Web-Development), Business Wire, 16 Jan 2026
- [Cloudflare Pages vs Workers: which should you choose?](https://flaviocopes.com/cloudflare-pages-vs-workers/), Flavio Copes
- [View Transitions](https://developer.chrome.com/docs/web-platform/view-transitions), Chrome for Developers
- [Scroll-driven animations video course and support table](https://developer.chrome.com/blog/scroll-driven-animations-video-course), Chrome for Developers
- [JSON Resume schema](https://jsonresume.org/schema)
- [Webflow makes GSAP 100% free](https://webflow.com/blog/gsap-becomes-free), Webflow blog
