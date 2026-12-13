import { defineCollection, reference } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { isPlaceholder, wordCount } from './lib/placeholder';

// Text limits from the spec ("Content per act"). A drafted "[add …]" or "[confirm …]"
// value passes so the build stays green while the gap is still open.
const maxWords = (max: number) =>
  z.string().refine((s) => isPlaceholder(s) || wordCount(s) <= max, `At most ${max} words`);
const wordRange = (min: number, max: number) =>
  z.string().refine((s) => {
    const n = wordCount(s);
    return isPlaceholder(s) || (n >= min && n <= max);
  }, `Between ${min} and ${max} words`);

const metric = z.object({
  value: z.string(), // '0.0012'
  label: z.string(), // 'teacher-forced NRMSE, ESN'
  source: z.string().min(1), // every number names its source
});

const quote = z.object({ text: z.string(), by: z.string(), source: z.string().min(1) });

const eras = defineCollection({
  loader: file('src/content/eras.yaml'),
  schema: z.object({
    year: z.number().int(),
    act: z.enum(['I', 'II', 'III', 'IV']),
    title: z.string(),
    dream: z.string(),
    anchor: z.string(),
    /** Prologue charge colour: particles, light and palms while this era is the target. */
    charge: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    /** Shown under the light while the time machine travels here. */
    quote: quote.optional(),
  }),
});

const profile = defineCollection({
  loader: file('src/content/profile.yaml'),
  schema: z.object({
    name: z.string(),
    displayName: z.string(),
    greeting: maxWords(14),
    headline: z.string(),
    pitch: z.string(),
    /** The About (at most 100 words): the notebook on the desk in the room (Act III). */
    about: maxWords(100).optional(),
    location: z.string(),
    place: z.object({ region: z.string(), countryCode: z.string().length(2) }),
    /** Where you are from, and where you studied: the student card in the room (Act III). */
    home: z.string(),
    studied: z.string(),
    languages: z
      .array(
        z.strictObject({ name: z.string(), level: z.enum(['Native', 'Professional', 'Basic']) }),
      )
      .min(1),
    links: z.object({
      email: z.string().optional(),
      github: z.url().optional(),
      linkedin: z.url().optional(),
    }),
  }),
});

const skills = defineCollection({
  loader: file('src/content/skills.yaml'),
  schema: z.object({
    name: z.string(),
    order: z.number(),
    tools: z
      .array(
        // Strict: a stray key usually means a YAML slip (an unquoted comma splits a name).
        z.strictObject({
          name: z.string(),
          tier: z.enum(['Daily', 'Comfortable', 'Familiar']),
          evidence: z.array(reference('projects')).default([]),
          /** Work that proves it, alongside the projects (since 7 Dec 2026). */
          work: z.array(reference('experience')).default([]),
          /** A landmark star on the star map (Act I): always labelled, with a full card. */
          landmark: z.boolean().default(false),
          /** The year you first used it ("2023"), for the star's card. */
          firstUsed: z.string().optional(),
        }),
      )
      .max(8),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().max(60),
      cartridge: z.string().max(18),
      summary: z.string().max(140),
      role: z.string(),
      period: z.object({ start: z.string(), end: z.string().optional() }),
      status: z.enum(['completed', 'in-progress', 'under-review', 'archived']),
      featured: z.boolean().default(false),
      order: z.number(),
      tags: z.array(z.string()).max(6),
      skills: z.array(reference('skills')),
      highlight: metric.optional(),
      links: z
        .object({ repo: z.url().optional(), paper: z.url().optional(), demo: z.url().optional() })
        .default({}),
      cli: z.array(z.string()).max(10).default([]),
      cover: image().optional(),
      resume: z.object({ include: z.boolean(), bullets: z.array(z.string().max(160)).max(3) }),
    }),
});

const philosophy = defineCollection({
  loader: file('src/content/philosophy.yaml'),
  schema: z.object({
    closingLine: z.string(),
    body: wordRange(60, 100),
    origin: maxWords(60),
  }),
});

const education = defineCollection({
  loader: file('src/content/education.yaml'),
  schema: z.object({
    institution: z.string(),
    location: z.string(),
    degree: z.string(),
    start: z.string(),
    end: z.string(),
    grade: z.string().optional(),
    project: z.string().optional(),
    units: z.array(z.string()).max(6).default([]),
  }),
});

// Work, newest first. Feeds /resume (Experience), resume.json (work) and Act II's Now window.
const experience = defineCollection({
  loader: file('src/content/experience.yaml'),
  schema: z.object({
    organisation: z.string(),
    role: z.string(),
    start: z.string(),
    /** Left out while it is your current role. */
    end: z.string().optional(),
    location: z.string(),
    order: z.number(),
    bullets: z.array(z.string().max(160)).max(3),
  }),
});

// Act II · 2099: what comes next, as windows pinned to places on the hologram Earth.
const place = z.strictObject({
  name: z.string(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
const windowBase = { label: z.string().max(16), order: z.number() };
const next = defineCollection({
  loader: file('src/content/next.yaml'),
  schema: z.discriminatedUnion('kind', [
    // A window with its own text.
    z.object({
      kind: z.literal('text'),
      ...windowBase,
      title: z.string().max(60),
      lines: z.array(maxWords(14)).max(3).default([]),
      place: place.optional(),
      projects: z.array(reference('projects')).default([]),
    }),
    // Windows whose text comes from another record, so it is written once.
    z.object({ kind: z.literal('languages'), ...windowBase, place: place.optional() }),
    z.object({
      kind: z.literal('research'),
      ...windowBase,
      publication: reference('publications'),
      place: place.optional(),
    }),
    // The glowing arc between two windows, labelled with its year.
    z.object({ kind: z.literal('path'), from: z.string(), to: z.string(), label: z.string() }),
  ]),
});

// Act III · the photo board. A photo without an image (or a story still to write) stays out
// of production; the one marked origin carries the origin note.
const photos = defineCollection({
  loader: file('src/content/photos.yaml'),
  schema: ({ image }) =>
    z.object({
      caption: z.string().max(40),
      story: maxWords(40),
      image: image().optional(),
      origin: z.boolean().default(false),
      order: z.number(),
    }),
});

const publications = defineCollection({
  loader: file('src/content/publications.yaml'),
  schema: z.object({
    title: z.string(),
    status: z.enum(['In preparation', 'Submitted to RECOMB 2027', 'Under review', 'Accepted']),
    project: reference('projects').optional(),
    url: z.url().optional(),
  }),
});

const architecture = defineCollection({
  loader: file('src/content/architecture.yaml'),
  schema: z.object({
    title: z.string(),
    project: reference('projects'),
    caption: maxWords(20),
    stages: z
      .array(z.strictObject({ label: z.string().max(28), detail: maxWords(18).optional() }))
      .min(3)
      .max(6),
  }),
});

const credit = z.discriminatedUnion('kind', [
  // A font's name, licence and copyright line come from its installed package.
  z.strictObject({
    kind: z.literal('font'),
    package: z.string().startsWith('@fontsource'),
    use: z.string(),
  }),
  z.strictObject({
    kind: z.enum(['code', 'service', 'art', 'audio']),
    name: z.string(),
    use: z.string(),
    licence: z.string(),
    url: z.url(),
    // The installed package whose licence must travel with each copy: in full in /licences.txt.
    notice: z.string().optional(),
  }),
]);

const colophon = defineCollection({
  loader: file('src/content/colophon.yaml'),
  schema: z.object({
    built: z.array(maxWords(45)).min(1),
    aiNote: maxWords(40).optional(),
    credits: z.array(credit).min(1),
  }),
});

export const collections = {
  colophon,
  eras,
  profile,
  skills,
  projects,
  philosophy,
  education,
  experience,
  next,
  photos,
  publications,
  architecture,
};
