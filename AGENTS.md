# Four Eras: rules for any coding agent

ccy's portfolio. One long desktop scroll falls from 2999 (a galaxy) through 2099 (a hologram
Earth) and the present (a room in Kuala Lumpur) to 1999 (a computer's own world). Astro builds it
as static pages; GSAP drives the scroll; three.js and 2D canvases draw the worlds.

- What to build and why: `Four Eras Portfolio — Website Specification.md`, the spec (long: search it,
  do not read it whole)
- How the code is laid out, and every command: `README.md`
- Changing how something looks: use the `change-art` skill in `.agents/skills/`.

## Never, without the owner saying so in this conversation

- Commit, push, open or merge a pull request, deploy, or rewrite history.
- Install a package, download a file, or add a service. Ask first, with its name, source and size.
- Publish anything personal. This repository is **public**. No phone number, home address, or
  location finer than the state; no work screens; no photo with another person's face. Do not
  open `.env`, `.dev.vars` or `private/`, and do not print what is in them.
- Change words the site says. They are the owner's, in `src/content/`. A value that starts with
  `[add …]` or `[confirm …]` is waiting for the owner: never fill one in, and never invent a
  number, date, metric or quotation.

## Always

- **Work on your own branch**, one piece of work at a time. Stay out of files you were not asked to
  change; another agent may be working on those.
- **Frames come first.** No frame may take over 33 ms on integrated graphics. Scenes load one
  ahead and rest two away. Each scene may add at most 600 KB compressed; the prologue's first
  view at most 400 KB.
- **Keep the fallbacks**: reduced motion, small screens, no WebGL and no JavaScript each get a
  still version with the same words.
- **Words are real text** in the page, never painted into a picture. Text needs 4.5:1 contrast
  against what is really behind it, parts of controls 3:1.
- **No `style="…"` attributes** in markup: the Content-Security-Policy blocks them. Pass a value as
  a `data-` attribute and set it from script, or use a class.
- Nothing flashes more than three times a second.
- British spelling, plain sentences, comments that say why.

## Before you say it is done

```bash
npm run verify     # types, lint, formatting, unit tests, build, PDF, browser tests
npm run trace      # frame times on the slower graphics card: compare with a run from before
```

Report what each printed, failures included. Do not weaken a test or a budget to make it pass: if
one is wrong, say so and let the owner decide.
