// Public counter for the BIR Open Mic (the tip jar script posts here). Counts only, nothing about the visitor is kept.
//   POST /api/traffic-event  { t: "play" | "tip", host: <site id>, artist: <artist id> }  -> 204
// The embed page is served from this site, so its posts are same-origin too. Bad or odd requests are ignored quietly.

import { validateEvent, record, realTrafficStore } from '../edge-lib/traffic.js';

const HEAD = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const done = (status) => new Response(null, { status: status, headers: HEAD });

export async function handle(request, store, now) {
  if (request.method !== 'POST') return done(405);
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return done(403);
  const len = parseInt(request.headers.get('content-length') || '0', 10);
  if (len > 2000) return done(413);
  let body;
  try { body = JSON.parse(await request.text()); } catch (e) { return done(400); }
  const ev = validateEvent(body);
  if (!ev) return done(400);
  try { await record(store, ev, now); } catch (e) { return done(204); } // a counting hiccup must never bother a listener
  return done(204);
}

export default async (request) => handle(request, await realTrafficStore(), Date.now());

export const config = { path: '/api/traffic-event' };
