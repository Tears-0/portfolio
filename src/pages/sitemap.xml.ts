import type { APIRoute } from 'astro';
import { SITE_URL, caseStudyReady, getFeaturedProjects } from '../lib/content';

/**
 * The pages search engines should index: the summary, the resume, the colophon and every case
 * study that is written. /descent stays out until it replaces / at launch (M7).
 */
export const GET: APIRoute = async () => {
  const studies = (await getFeaturedProjects()).filter(caseStudyReady);
  const paths = ['/', '/resume', '/colophon', ...studies.map((p) => `/projects/${p.id}`)];
  const urls = paths.map((path) => `  <url><loc>${new URL(path, SITE_URL).href}</loc></url>`);
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
