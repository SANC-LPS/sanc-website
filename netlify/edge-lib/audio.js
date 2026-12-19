// Protected audio (ROADMAP item 24). Songs live in a private Netlify Blobs store named `audio`, never in the public repo.
// A song is cut into 2 MiB pieces so that a listener's player can ask for any part of it (HTTP Range) and each answer
// stays far under the ~6 MB limit on a function response: keys `a/<id>/<n>` for the pieces, `a/<id>/m` for the manifest.
// The player gets a signed link that stops working after a few hours (`/api/audio/<id>.<expiry>.<signature>`), from
// `/api/audio-token`, which only answers a page on this site. Signed with TOOLS_SESSION_SECRET.

export const CHUNK = 2 * 1024 * 1024;
export const TOKEN_MS = 3 * 3600 * 1000; // long enough for a one-hour set plus seeking
export const AUDIO_TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', wav: 'audio/wav' };
export const ID_RE = /^[a-f0-9]{16}$/;

const enc = new TextEncoder();

// The store is { get(key) -> object|null, set(key, obj), del(key), getRaw(key) -> Buffer|null, setRaw(key, buffer) }.
export async function realAudioStore() {
  const { getStore } = await import('@netlify/blobs');
  const s = getStore({ name: 'audio', consistency: 'strong' });
  return {
    get: async function (k) { return (await s.get(k, { type: 'json' })) || null; },
    set: async function (k, v) { await s.setJSON(k, v); },
    del: async function (k) { await s.delete(k); },
    getRaw: async function (k) { const r = await s.get(k, { type: 'arrayBuffer' }); return r ? Buffer.from(r) : null; },
    setRaw: async function (k, buf) { await s.set(k, buf); }
  };
}

export function newAudioId() {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.prototype.map.call(b, function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join('');
}

// Pieces first, manifest last: a song with no manifest does not exist yet.
export async function putAudio(store, id, buf, type) {
  if (!ID_RE.test(id)) throw new Error('Bad audio id.');
  const n = Math.max(1, Math.ceil(buf.length / CHUNK));
  for (let i = 0; i < n; i++) await store.setRaw('a/' + id + '/' + i, buf.subarray(i * CHUNK, Math.min(buf.length, (i + 1) * CHUNK)));
  await store.set('a/' + id + '/m', { type: type, size: buf.length, n: n });
}

export async function delAudio(store, id) {
  if (!ID_RE.test(id)) return;
  const m = await store.get('a/' + id + '/m');
  await store.del('a/' + id + '/m');
  if (m) for (let i = 0; i < m.n; i++) await store.del('a/' + id + '/' + i);
}

// One answer for a Range request: the piece that holds `start`, ending at the end of that piece or at `end`.
// Returns null when the song does not exist, or { unsatisfiable: true, size } when start is past the end.
export async function readSlice(store, id, start, end) {
  if (!ID_RE.test(id)) return null;
  const m = await store.get('a/' + id + '/m');
  if (!m) return null;
  if (start >= m.size) return { unsatisfiable: true, size: m.size };
  const i = Math.floor(start / CHUNK);
  const piece = await store.getRaw('a/' + id + '/' + i);
  if (!piece) return null;
  const from = start - i * CHUNK;
  const last = Math.min(end === undefined || end === null ? Infinity : end, i * CHUNK + piece.length - 1, m.size - 1);
  return { body: piece.subarray(from, last - i * CHUNK + 1), start: start, end: last, size: m.size, type: m.type };
}

// "bytes=a-b", "bytes=a-" or "bytes=-n" -> { start, end } (end may be undefined); null if not understood
export function parseRange(header, size) {
  if (!header) return { start: 0, end: undefined };
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  if (m[1] === '') { const n = Number(m[2]); return { start: Math.max(0, size - n), end: undefined }; }
  const start = Number(m[1]);
  const end = m[2] === '' ? undefined : Number(m[2]);
  if (end !== undefined && end < start) return null;
  return { start: start, end: end };
}

function b64u(bytes) { return Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function fromB64u(str) { return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/'), 'base64'); }
function hkey(secret) { return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); }

// <id>.<expiry ms>.<HMAC of "audio|id|expiry">
export async function signAudio(secret, id, now) {
  const exp = String(now + TOKEN_MS);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hkey(secret), enc.encode('audio|' + id + '|' + exp)));
  return { token: id + '.' + exp + '.' + b64u(sig), exp: Number(exp) };
}

// returns the song id, or '' when the link is forged, malformed or expired
export async function verifyAudio(secret, token, now) {
  if (!secret || secret.length < 32 || typeof token !== 'string') return '';
  const p = token.split('.');
  if (p.length !== 3 || !ID_RE.test(p[0]) || !/^\d{10,15}$/.test(p[1]) || Number(p[1]) <= now) return '';
  try {
    const ok = await crypto.subtle.verify('HMAC', await hkey(secret), fromB64u(p[2]), enc.encode('audio|' + p[0] + '|' + p[1]));
    return ok ? p[0] : '';
  } catch (e) { return ''; }
}

// Was this request made by a page on this site (the home page, the open mic page, or the embed, which is served from
// here too)? A browser says so with Sec-Fetch-Site / Origin / Referer. A page on another site fails. This stops
// hotlinking and casual downloading; a script can still forge the headers, which is why the links also expire.
export function fromThisSite(request, needHeader) {
  const host = new URL(request.url).host;
  const sfs = request.headers.get('sec-fetch-site');
  if (sfs && sfs !== 'same-origin') return false;
  const from = request.headers.get('origin') || request.headers.get('referer');
  if (from) { try { return new URL(from).host === host; } catch (e) { return false; } }
  return needHeader ? sfs === 'same-origin' : true;
}

// the song a session points at: a private id or a legacy public file
export function sessionKey(s) { return s && s.id ? 'private:' + s.id : String((s && s.file) || ''); }
