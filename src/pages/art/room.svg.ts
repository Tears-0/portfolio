import type { APIRoute } from 'astro';
import { stillSvg } from '../../scenes/room/still';

/**
 * The still room, built with the site from the same solids and camera as the 3D room (Act III):
 * the stacked page's room, reduced motion's, and the descent's wherever 3D cannot run. A plain
 * file, fetched only when shown.
 */
export const GET: APIRoute = () =>
  new Response(stillSvg(), { headers: { 'Content-Type': 'image/svg+xml' } });
