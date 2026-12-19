// Short-lived listening links for protected songs (ROADMAP item 24).
//   GET /api/audio-token?ids=<id>,<id>,...  -> { tokens: { <id>: { url, exp } } }
// Only a page on this site may ask (the embed page is served from here, so it can). A page on another site, or a bare
// request with no browser headers, gets 403. The songs themselves are in the private `audio` Blobs store.
import { signAudio, fromThisSite, realAudioStore, ID_RE } from '../edge-lib/audio.js';

const HEAD = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
function json(status, body) { return new Response(JSON.stringify(body), { status: status, headers: HEAD }); }

export async function handle(request, env, now, store) {
  if (request.method !== 'GET') return json(405, { error: 'Not allowed.' });
  const secret = String(env.TOOLS_SESSION_SECRET || '');
  if (secret.length < 32) return json(503, { error: 'Not set up.' });
  if (!fromThisSite(request, true)) return json(403, { error: 'Not allowed.' });
  const ids = String(new URL(request.url).searchParams.get('ids') || '').split(',').filter(Boolean);
  if (!ids.length || ids.length > 40 || !ids.every(function (x) { return ID_RE.test(x); })) return json(400, { error: 'Bad request.' });
  const tokens = {};
  for (const id of ids) {
    const m = await store.get('a/' + id + '/m');
    if (!m || m.live === false) continue; // a song that is not there, or not published yet, gets no link
    const t = await signAudio(secret, id, now);
    tokens[id] = { url: '/api/audio/' + t.token, exp: t.exp };
  }
  return json(200, { tokens: tokens });
}

export default async (request) => handle(request, { TOOLS_SESSION_SECRET: Netlify.env.get('TOOLS_SESSION_SECRET') }, Date.now(), await realAudioStore());
export const config = { path: '/api/audio-token' };
