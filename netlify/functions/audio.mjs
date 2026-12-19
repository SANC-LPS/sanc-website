// Streams a protected song in slices (ROADMAP item 24).
//   GET /api/audio/<id>.<expiry>.<signature>   with an optional Range header
// Each answer is one piece of at most 2 MiB (206 Partial Content), so it stays under the function size limit; the
// player keeps asking for the next part. Safari needs Range support to play audio at all.
import { verifyAudio, readSlice, parseRange, fromThisSite, realAudioStore } from '../edge-lib/audio.js';

function plain(status, text, extra) { return new Response(text, { status: status, headers: Object.assign({ 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, extra || {}) }); }

export async function handle(request, env, now, store) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return plain(405, 'Not allowed.');
  const secret = String(env.TOOLS_SESSION_SECRET || '');
  if (!fromThisSite(request, false)) return plain(403, 'Not allowed.');
  let token = '';
  try { token = decodeURIComponent(new URL(request.url).pathname.replace(/^\/api\/audio\//, '')); } catch (e) { return plain(403, 'Not allowed.'); }
  const id = await verifyAudio(secret, token, now);
  if (!id) return plain(403, 'This link has expired. Reload the page.');
  const first = await store.get('a/' + id + '/m');
  if (!first || first.live === false) return plain(404, 'Not found.');
  const range = parseRange(request.headers.get('range'), first.size);
  if (!range) return plain(416, 'Bad range.', { 'Content-Range': 'bytes */' + first.size });
  const r = await readSlice(store, id, range.start, range.end);
  if (!r) return plain(404, 'Not found.');
  if (r.unsatisfiable) return plain(416, 'Bad range.', { 'Content-Range': 'bytes */' + r.size });
  const head = {
    'Content-Type': r.type, 'Content-Length': String(r.body.length), 'Content-Range': 'bytes ' + r.start + '-' + r.end + '/' + r.size,
    'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=600', 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow'
  };
  return new Response(request.method === 'HEAD' ? null : new Uint8Array(r.body), { status: 206, headers: head });
}

export default async (request) => handle(request, { TOOLS_SESSION_SECRET: Netlify.env.get('TOOLS_SESSION_SECRET') }, Date.now(), await realAudioStore());
export const config = { path: '/api/audio/*' };
