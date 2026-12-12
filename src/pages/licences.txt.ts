import type { APIRoute } from 'astro';
import { getEntry } from 'astro:content';
import { fontCredit, licenceText } from '../lib/fonts';

/**
 * The full licence of every font and of the code whose licence asks for its notice to travel
 * with each copy (the SIL Open Font License and MIT both do; the build strips comments, so the
 * scripts no longer carry it). Read from the installed packages; linked from the colophon.
 */
export const GET: APIRoute = async () => {
  const credits = (await getEntry('colophon', 'main'))?.data.credits ?? [];
  const fonts = credits.flatMap((c) =>
    c.kind === 'font' ? [{ name: fontCredit(c.package).family, text: licenceText(c.package) }] : [],
  );
  const code = credits.flatMap((c) =>
    c.kind !== 'font' && c.notice ? [{ name: c.name, text: licenceText(c.notice) }] : [],
  );
  const rule = '='.repeat(80);
  const seen = new Set<string>(); // a family can come in two packages
  const parts = [...code, ...fonts]
    .filter(({ name }) => !seen.has(name) && seen.add(name))
    .map(({ name, text }) => `${rule}\n${name}\n${rule}\n\n${text}\n`);
  return new Response(parts.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
