import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RESUME_FILE } from '../../src/lib/resume-file';

const DIST = 'dist';
const read = (file: string) => readFileSync(join(DIST, file), 'utf8');
const decode = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&#x27;', "'")
    .replaceAll('&amp;', '&');

/** Featured project titles, read straight from the content files. */
const featuredTitles = readdirSync('src/content/projects')
  .map((f) => readFileSync(join('src/content/projects', f), 'utf8'))
  .filter((md) => /^featured:\s*true\s*$/m.test(md))
  .map((md) =>
    md
      .match(/^title:\s*(.+)$/m)![1]!
      .replace(/^'(.*)'$/, '$1')
      .trim(),
  );

/** Featured project slugs, in the same way: each one has a case-study page. */
const featuredSlugs = readdirSync('src/content/projects')
  .filter((f) =>
    /^featured:\s*true\s*$/m.test(readFileSync(join('src/content/projects', f), 'utf8')),
  )
  .map((f) => f.replace(/\.mdx?$/, ''));

/** Every page and data file, case studies included (dist/projects/…). */
const publicFiles = readdirSync(DIST, { recursive: true, encoding: 'utf8' })
  .map((f) => f.replaceAll('\\', '/'))
  .filter((f) => /\.(html|json)$/.test(f));

/** A case study whose body still has a gap is not ready: nothing links to it, search skips it. */
const isReady = (slug: string) => {
  const md = readFileSync(join('src/content/projects', `${slug}.md`), 'utf8');
  const body = md.replace(/^---[\s\S]*?---/, '').trim();
  return body !== '' && !/\[add\b/i.test(body);
};

describe('the built site', () => {
  it('has every page the spec lists so far', () => {
    for (const page of [
      'index.html',
      'resume.html',
      'resume.json',
      '404.html',
      'descent.html',
      'colophon.html',
    ]) {
      expect(existsSync(join(DIST, page)), page).toBe(true);
    }
  });

  it('shows every featured project on the static page, the descent and the resume', () => {
    expect(featuredTitles.length).toBeGreaterThanOrEqual(3);
    for (const page of ['index.html', 'descent.html', 'resume.html']) {
      const text = decode(read(page));
      for (const title of featuredTitles) expect(text, `${title} on ${page}`).toContain(title);
    }
  });

  it('never publishes a draft gap or a confirm marker', () => {
    for (const file of publicFiles) {
      expect(read(file), file).not.toMatch(/\[(add|confirm)\b/i);
    }
  });

  it('shows the current role and the degree on the static page and the resume', () => {
    for (const page of ['index.html', 'resume.html']) {
      const text = decode(read(page));
      expect(text, page).toContain('BizPal by Simplify');
      expect(text, page).toContain('Full Stack Developer');
      expect(text, page).toContain('Bachelor of Computer Science (Honours)');
    }
  });

  it('serialises work, education dates and languages in resume.json', () => {
    const json = JSON.parse(read('resume.json')) as {
      work: { name: string; position: string; startDate?: string; endDate?: string }[];
      education: { startDate?: string; endDate?: string }[];
      languages: { language: string; fluency: string }[];
    };
    expect(json.work[0]).toMatchObject({
      name: 'BizPal by Simplify',
      position: 'Full Stack Developer',
      startDate: '2026-09',
    });
    expect(json.work[0]!.endDate).toBeUndefined();
    expect(json.education[0]).toMatchObject({ startDate: '2022-10', endDate: '2026-12' });
    expect(json.languages.map((l) => l.language)).toEqual(['Mandarin', 'English', 'Malay']);
  });

  it('keeps the phone number out of every public file', () => {
    let phone: string | undefined;
    try {
      phone = readFileSync('.env', 'utf8')
        .match(/^RESUME_PHONE=(.+)$/m)?.[1]
        ?.trim();
    } catch {
      phone = undefined;
    }
    for (const file of publicFiles) {
      const content = read(file);
      expect(content, file).not.toMatch(/href="tel:/);
      if (phone) expect(content.includes(phone), `phone in ${file}`).toBe(false);
    }
  });

  it('serialises the resume in the JSON Resume schema', () => {
    const json = JSON.parse(read('resume.json'));
    expect(json.basics.name).toBe('Chong Chi Yang');
    expect(json.projects.length).toBeGreaterThan(0);
    expect(json.skills.length).toBeGreaterThan(0);
  });

  it('has a case-study page for every featured project, linked only once it is written', () => {
    expect(featuredSlugs.length).toBeGreaterThanOrEqual(3);
    const linking = ['index.html', 'descent.html'].map((page) => read(page));
    for (const slug of featuredSlugs) {
      const page = `projects/${slug}.html`;
      expect(existsSync(join(DIST, page)), page).toBe(true);
      const html = read(page);
      const noindex = html.includes('<meta name="robots" content="noindex"');
      const linked = linking.some((h) => h.includes(`href="/projects/${slug}"`));
      expect(noindex, `${page} noindex`).toBe(!isReady(slug));
      expect(linked, `${page} linked`).toBe(isReady(slug));
    }
  });

  it('shows every tool, with its tier, on the static page and on the star map', () => {
    // Each group with its tools: one star per tool in the descent's Act I.
    const groups = readFileSync('src/content/skills.yaml', 'utf8')
      .split(/^- id: /m)
      .slice(1)
      .map((group) =>
        [...group.matchAll(/- name: '?(.+?)'?\n\s+tier: (\w+)/g)].map((m) => ({
          name: m[1]!,
          tier: m[2]!,
        })),
      );
    expect(groups.flat().length).toBeGreaterThan(10);
    const pages = [
      ['index.html', groups.flat()],
      ['descent.html', groups.flat()],
    ] as const;
    for (const [page, tools] of pages) {
      const text = decode(read(page)).replace(/\s+/g, ' ');
      for (const { name, tier } of tools) {
        expect(text, `${name} on ${page}`).toContain(`${name} ${tier}`);
      }
    }
  });

  it('charts every tool as a placed, focusable star, and links each landmark card to its proof', () => {
    const html = read('descent.html');
    const stars = [...html.matchAll(/<li class="i-star[^"]*"[^>]*>/g)].map((m) => m[0]);
    const tools = [...readFileSync('src/content/skills.yaml', 'utf8').matchAll(/- name: /g)].length;
    expect(stars.length).toBe(tools);
    for (const li of stars) expect(li).toMatch(/data-u="-?\d\.\d{4}" data-v="-?\d\.\d{4}"/);
    expect(
      [...html.matchAll(/<button class="i-star-button" type="button" data-star=/g)].length,
    ).toBe(tools);
    // Each landmark's card exists, is named by its button, and links to a cartridge or a page.
    const cards = [...html.matchAll(/aria-controls="(card-[a-z0-9-]+)"/g)].map((m) => m[1]!);
    expect(cards.length).toBeGreaterThan(3);
    for (const id of cards) {
      expect(html).toContain(`id="${id}"`);
    }
    for (const [, href] of html.matchAll(/class="i-card[\s\S]*?href="([^"]+)"/g)) {
      expect(href).toMatch(/^(#project-[a-z0-9-]+|\/projects\/[a-z0-9-]+\/)$/);
    }
    // The cosmos canvas sits behind the layers, once.
    expect(html.match(/data-cosmos-canvas/g)?.length).toBe(1);
  });

  it('pins Act II’s windows to places, with the 2028 path and a still globe for the fallback', () => {
    const html = read('descent.html');
    const windows = [...html.matchAll(/<article class="ii-window"[^>]*>/g)].map((m) => m[0]);
    expect(windows.length).toBeGreaterThanOrEqual(4);
    for (const w of windows) expect(w).toMatch(/tabindex="0"/);
    // Each placed window carries its anchor (its leader line is drawn in the cosmos canvas).
    const placed = [
      ...html.matchAll(/data-place="([a-z]+)" data-lat="(-?[\d.]+)" data-lon="(-?[\d.]+)"/g),
    ];
    expect(placed.map((m) => m[1])).toEqual(expect.arrayContaining(['now', 'next', 'focus']));
    expect(html).toMatch(/data-path-from="now" data-path-to="next" data-path-label="2028"/);
    // The still globe is a real file with the coast, the graticule and the anchors.
    expect(html).toContain('src="/art/neon-atlas.svg"');
    const svg = read('art/neon-atlas.svg');
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.match(/<path /g)?.length).toBeGreaterThanOrEqual(3);
    expect(svg.match(/<circle [^>]*r="3.2"/g)?.length).toBe(placed.length);
    expect(svg.length).toBeLessThan(60_000);
    // The data behind it is credited.
    expect(read('colophon.html')).toMatch(/Natural Earth/);
    expect(read('colophon.html')).toMatch(/Chakra Petch/);
  });

  it('serves the full licence of every font and of three.js, which the build strips', () => {
    expect(read('colophon.html')).toContain('href="/licences.txt"');
    const text = read('licences.txt');
    expect(text).toMatch(/three\.js authors/i);
    expect(text).toContain('Permission is hereby granted, free of charge');
    const families = [
      'Inter',
      'Space Grotesk',
      'JetBrains Mono',
      'Chakra Petch',
      'VT323',
      'Pixelify Sans',
      'Noto Sans',
    ];
    for (const family of families) expect(text, family).toContain(`\n${family}\n`);
    expect(text.match(/SIL OPEN FONT LICENSE Version 1\.1/g)?.length).toBe(families.length);
  });

  it('puts Act III’s objects on the room, each ring opening its own card, with a still room', () => {
    const html = read('descent.html');
    expect(html).toContain('data-room-slot');
    expect(html).toContain('src="/art/room.svg"');
    const objects = [
      ...html.matchAll(
        /data-object="([a-z0-9-]+)" data-anchor="(-?[\d.]+) (-?[\d.]+) (-?[\d.]+)"/g,
      ),
    ];
    const ids = objects.map((m) => m[1]);
    expect(ids).toEqual(expect.arrayContaining(['campus', 'resume', 'card', 'phone', 'pc']));
    for (const id of ids) {
      expect(html).toContain(`aria-controls="room-${id}"`);
      expect(html).toContain(`id="room-${id}"`);
    }
    // Photos show only once they have an image and a story; none do yet.
    expect(ids.some((id) => id!.startsWith('photo-'))).toBe(false);
    // The contact card keeps the email obfuscated, like every other page.
    expect(html).not.toMatch(/[\w.+-]+@cccy\.im/);
    const svg = read('art/room.svg');
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.length).toBeLessThan(120_000);
  });

  it('puts every project in a cartridge and ends the descent on the mail window', () => {
    const html = read('descent.html');
    const count = readdirSync('src/content/projects').filter((f) => f.endsWith('.md')).length;
    expect(count).toBe(6);
    for (let n = 1; n <= count; n++)
      expect(html, `cartridge ${n}`).toContain(`cartridge_0${n}.exe`);
    expect(html).toMatch(/<form[^>]*action="\/api\/contact"[^>]*data-mail-form/);
    expect(html).toContain('id="contact-title"');
    // Every field has a label, and the resume sits under the window.
    for (const field of ['name', 'email', 'subject', 'message']) {
      expect(html, field).toContain(`for="mail-${field}"`);
      expect(html, field).toMatch(new RegExp(`id="mail-${field}"[^>]*name="${field}"`));
    }
    const under = html.slice(html.indexOf('data-mail-form'));
    expect(under).toContain('href="/resume"');
    expect(under).toContain(`href="/${RESUME_FILE}"`);
  });

  it('gives an ARCH tab to the projects that have an architecture, and only to them', () => {
    const html = read('descent.html');
    const yaml = readFileSync('src/content/architecture.yaml', 'utf8');
    const drawn = [...yaml.matchAll(/^\s+project:\s*(\S+)/gm)].map((m) => m[1]!).sort();
    const tabs = [...html.matchAll(/id="tab-arch-([\w-]+)"/g)].map((m) => m[1]!).sort();
    expect(drawn.length).toBeGreaterThan(0);
    expect(tabs).toEqual(drawn);
    for (const slug of drawn) {
      const panel = html.slice(html.indexOf(`id="panel-arch-${slug}"`));
      expect(panel.slice(0, panel.indexOf('</ol>')).match(/<li/g)?.length).toBeGreaterThanOrEqual(
        3,
      );
    }
  });

  it('builds the four eras in order, with each quote ready for the travel', () => {
    const html = read('descent.html');
    const order = ['act-2999', 'contraction', 'act-2099', 'noon', 'act-now', 'boot', 'act-1999'];
    const at = order.map((id) => html.indexOf(`data-scene="${id}"`));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    const eras = JSON.parse(html.match(/id="era-data"[^>]*>([^<]+)</)![1]!) as {
      quote?: unknown;
    }[];
    expect(eras.map((e) => Boolean(e.quote))).toEqual([false, true, true, true]);
  });

  it('keeps the descent out of search results until launch', () => {
    expect(read('descent.html')).toContain('<meta name="robots" content="noindex"');
  });

  it('gives every shared page its picture, and search engines a map of what is written', () => {
    for (const page of ['index.html', 'resume.html', 'colophon.html'])
      expect(read(page), page).toContain('property="og:image" content="https://cccy.im/card.jpg"');
    expect(existsSync(join(DIST, 'card.jpg'))).toBe(true);
    expect(existsSync(join(DIST, 'favicon.svg'))).toBe(true);
    const listed = [...read('sitemap.xml').matchAll(/<loc>https:\/\/cccy\.im([^<]*)<\/loc>/g)].map(
      (m) => m[1]!,
    );
    expect(listed).toEqual([
      '/',
      '/resume',
      '/colophon',
      ...featuredSlugs.filter(isReady).map((slug) => `/projects/${slug}`),
    ]);
    expect(read('robots.txt')).toContain('Sitemap: https://cccy.im/sitemap.xml');
  });

  it('keeps the space between a sentence and the next one', () => {
    // Astro drops a line break before a tag, so "sectors.<span>Landmarks" can slip in.
    for (const page of ['index.html', 'descent.html', 'colophon.html'])
      expect(
        read(page).match(/[a-z][.,;]<(?:span|a|em|strong)\b[^>]*>[A-Za-z]/g) ?? [],
        page,
      ).toEqual([]);
  });

  it('links to a case study only where there is a page for it', () => {
    for (const page of ['index.html', 'descent.html'])
      for (const [, slug] of read(page).matchAll(/href="\/projects\/([\w-]+)\/?"/g))
        expect(existsSync(join(DIST, 'projects', `${slug}.html`)), `${page}: ${slug}`).toBe(true);
  });

  it('keeps the static page light: no animation runtime', () => {
    const scripts = [...read('index.html').matchAll(/<script[^>]*src="([^"]+)"/g)].map(
      (m) => m[1]!,
    );
    for (const src of scripts) {
      expect(readFileSync(join(DIST, src), 'utf8')).not.toMatch(/ScrollTrigger/);
    }
  });
});
