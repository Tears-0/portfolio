import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { identityFacts, type Fact } from './identity';
import { publishText } from './placeholder';
import type { EraId } from '../scenes/registry';
import { RESUME_FILE } from './resume-file';

/**
 * One place to read the content records, so the static page, /resume, resume.json and the
 * descent always render the same data (the spec's parity rule).
 */
const byOrder = <T extends { data: { order: number } }>(a: T, b: T) => a.data.order - b.data.order;

export async function getProfile(): Promise<CollectionEntry<'profile'>['data']> {
  const entry = await getEntry('profile', 'ccy');
  if (!entry) throw new Error('Missing profile record (src/content/profile.yaml)');
  return entry.data;
}

export async function getPhilosophy(): Promise<CollectionEntry<'philosophy'>['data']> {
  const entry = await getEntry('philosophy', 'main');
  if (!entry) throw new Error('Missing philosophy record (src/content/philosophy.yaml)');
  return entry.data;
}

export const getProjects = async () => (await getCollection('projects')).sort(byOrder);
export const getFeaturedProjects = async () => (await getProjects()).filter((p) => p.data.featured);
export const getLabProjects = async () => (await getProjects()).filter((p) => !p.data.featured);
export const getSkills = async () => (await getCollection('skills')).sort(byOrder);
export const getEducation = async () => getCollection('education');
export const getExperience = async () => (await getCollection('experience')).sort(byOrder);
export const getPhotos = async () => (await getCollection('photos')).sort(byOrder);

/** Act II's windows in order (the path between two of them is left out). */
export async function getNextWindows() {
  const entries = await getCollection('next');
  const windows = entries.flatMap((e) => (e.data.kind === 'path' ? [] : [{ id: e.id, ...e.data }]));
  return windows.sort((a, b) => a.order - b.order);
}

/**
 * Now, Next, Focus and Based, from the experience, Act II's windows and the profile; any fact
 * whose text is still a gap is left out of production pages.
 */
export async function getIdentityFacts(): Promise<Fact[]> {
  const [profile, experience, windows] = await Promise.all([
    getProfile(),
    getExperience(),
    getNextWindows(),
  ]);
  const current = experience.find((e) => e.data.end === undefined)?.data;
  const text = (id: string) => {
    const w = windows.find((x) => x.id === id);
    return w && w.kind === 'text' ? w : undefined;
  };
  return identityFacts({
    role: current,
    next: text('next'),
    focus: text('focus'),
    location: profile.location,
  }).flatMap((fact) => {
    const value = publishText(fact.value);
    return value ? [{ ...fact, value }] : [];
  });
}
export const getPublications = async () => getCollection('publications');

export interface Architecture {
  title: string;
  caption: string;
  stages: { label: string; detail?: string }[];
}

/**
 * Each project's architecture, by project slug (Act IV's ARCH tab and the console's `arch`).
 * A detail that still has a gap is left out of production pages; its stage stays.
 */
export async function getArchitectures(): Promise<ReadonlyMap<string, Architecture>> {
  return new Map(
    (await getCollection('architecture')).map(({ data }) => [
      data.project.id,
      {
        title: data.title,
        caption: data.caption,
        stages: data.stages.map(({ label, detail }) => ({ label, detail: publishText(detail) })),
      },
    ]),
  );
}

export async function getEras() {
  return (await getCollection('eras'))
    .map((era) => ({ id: era.id as EraId, ...era.data }))
    .sort((a, b) => b.year - a.year);
}

export const STATUS_LABEL: Record<CollectionEntry<'projects'>['data']['status'], string> = {
  completed: 'Completed',
  'in-progress': 'In progress',
  'under-review': 'Under review',
  archived: 'Archived',
};

/** "Oct 2026 – present", or undefined while the start date is still a gap. */
export function formatPeriod(period: { start: string; end?: string }): string | undefined {
  const start = publishText(period.start);
  if (!start) return undefined;
  const end = period.end === undefined ? 'present' : publishText(period.end);
  return end ? `${start} – ${end}` : start;
}

/**
 * A project's case study is ready once its body is written: production pages only link to
 * it then (the page itself always exists, kept out of search until it is ready). Only featured
 * projects have one: a lab entry's body is a note to ourselves, with no page to link to.
 */
export const caseStudyReady = (project: CollectionEntry<'projects'>): boolean =>
  project.data.featured && publishText(project.body?.trim() || undefined) !== undefined;

/** "hello@cccy.im" → parts for the obfuscated email (built by JavaScript on the page). */
export function splitEmail(email: string | undefined) {
  if (!email?.includes('@')) return undefined;
  const [user, domain] = email.split('@') as [string, string];
  return { user, domain };
}

/** A profile URL as short readable text: "github.com/name", never "click here". */
export const shortUrl = (url: string): string =>
  url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

export const SITE_URL = 'https://cccy.im';
export const RESUME_PDF = `/${RESUME_FILE}`;
