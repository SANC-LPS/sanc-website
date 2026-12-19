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
    list: async function (prefix) { const r = await s.list({ prefix: prefix }); return (r.blobs || []).map(function (x) { return x.key; }); },
    getRaw: async function (k) { const r = await s.get(k, { type: 'arrayBuffer' }); return r ? Buffer.from(r) : null; },
    setRaw: async function (k, buf) { await s.set(k, buf); }
  };
}

// A song can be written as it arrives, a piece at a time, without ever holding it all in memory (a one-hour set is about
// 58 MB). `live: false` keeps it out of reach of /api/audio-token until Abe publishes it (setLive).
export function audioWriter(store, id) {
  let pending = Buffer.alloc(0), n = 0, size = 0;
  async function flush(all) {
    while (pending.length >= CHUNK || (all && pending.length)) {
      const part = pending.subarray(0, CHUNK);
      pending = pending.subarray(part.length);
      await store.setRaw('a/' + id + '/' + n, part);
      n++;
    }
  }
  return {
    add: async function (buf) { size += buf.length; pending = pending.length ? Buffer.concat([pending, buf]) : Buffer.from(buf); await flush(false); },
    size: function () { return size; },
    finish: async function (type, live) { await flush(true); await store.set('a/' + id + '/m', { type: type, size: size, n: Math.max(1, n), live: live !== false }); },
    abort: async function () { for (let i = 0; i < n; i++) await store.del('a/' + id + '/' + i); }
  };
}

export async function setLive(store, id, live) {
  const m = await store.get('a/' + id + '/m');
  if (!m) return false;
  m.live = live !== false;
  await store.set('a/' + id + '/m', m);
  return true;
}

// Uploads arrive already cut to size: every piece but the last is exactly CHUNK bytes, and each is written straight to its
// final key `a/<id>/<n>`, so finishing an hour-long song only writes the manifest (a function must answer within seconds).
// A piece is refused for an id that already has a manifest, so nobody can overwrite a song that exists.
export async function putPiece(store, id, index, buf, last) {
  if (!ID_RE.test(id)) return 'That upload was not valid. Start again.';
  if (await store.get('a/' + id + '/m')) return 'That upload id is already used. Start the song again.';
  if (buf.length < 1 || buf.length > CHUNK || (!last && buf.length !== CHUNK)) return 'That upload piece was the wrong size. Start the song again.';
  await store.setRaw('a/' + id + '/' + index, buf);
  return '';
}

// Checks all `count` pieces are there, finds the type from the first, the size from the last, and writes the manifest.
// Returns { ext, size } or { error }.
export async function finishPieces(store, id, count, sniff, maxBytes, live) {
  const have = new Set(await store.list('a/' + id + '/'));
  for (let i = 0; i < count; i++) if (!have.has('a/' + id + '/' + i)) return { error: 'Part of the song did not arrive. Start the song again.' };
  const first = await store.getRaw('a/' + id + '/0');
  const ext = sniff(first);
  if (!ext) return { error: 'That does not look like an mp3, m4a, ogg or wav audio file.' };
  const lastPiece = count === 1 ? first : await store.getRaw('a/' + id + '/' + (count - 1));
  if (!lastPiece || lastPiece.length > CHUNK) return { error: 'That upload piece was the wrong size. Start the song again.' };
  const size = (count - 1) * CHUNK + lastPiece.length;
  if (size > maxBytes) return { error: 'That file is over ' + (maxBytes / 1000000) + ' MB.' };
  await store.set('a/' + id + '/m', { type: AUDIO_TYPES[ext], size: size, n: count, live: live !== false });
  return { ext: ext, size: size };
}

export async function dropPieces(store, id, count) { for (let i = 0; i < count; i++) { try { await store.del('a/' + id + '/' + i); } catch (e) { /* nothing there */ } } }

export function newAudioId() {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.prototype.map.call(b, function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join('');
}

// Pieces first, manifest last: a song with no manifest does not exist yet.
export async function putAudio(store, id, buf, type, live) {
  if (!ID_RE.test(id)) throw new Error('Bad audio id.');
  const n = Math.max(1, Math.ceil(buf.length / CHUNK));
  for (let i = 0; i < n; i++) await store.setRaw('a/' + id + '/' + i, buf.subarray(i * CHUNK, Math.min(buf.length, (i + 1) * CHUNK)));
  await store.set('a/' + id + '/m', { type: type, size: buf.length, n: n, live: live !== false });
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

// ---- Library and set list (ROADMAP item 25) ----
// An owner is site.json `tipJar` (Abe's SANC sessions) or one `tipJar.guests[]` entry. Its `sessions` are the library; the
// optional `setList` is the ordered list of song ids that play. No setList means every session plays, newest first.
// Only protected songs (ids) can be named; an older public file is in the library but never on a set list.
// lib/tipjar.js stops the build on a setList that names a missing id or is empty, so every change here keeps that true.
function songIds(owner) {
  return (Array.isArray(owner.sessions) ? owner.sessions : []).filter(function (s) { return s && s.id; })
    .map(function (s, i) { return { id: String(s.id), date: String(s.date || ''), i: i }; })
    .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : a.i - b.i; })
    .map(function (x) { return x.id; });
}
// the ids playing now, in play order
export function setListIds(owner) {
  return Array.isArray(owner.setList) ? owner.setList.map(String) : songIds(owner);
}
// Set the set list to `ids` (every one must be a protected song in the library, none twice, at least one). '' = done, else the reason.
export function pickSetList(owner, ids) {
  if (!Array.isArray(ids) || !ids.length) return 'Keep at least one song on the set list.';
  const have = songIds(owner), seen = {};
  for (const raw of ids) {
    const id = String(raw);
    if (have.indexOf(id) < 0) return 'One of those songs is not in the library any more. Reload the page.';
    if (seen[id]) return 'A song is on the set list twice.';
    seen[id] = true;
  }
  owner.setList = ids.map(String);
  return '';
}
// a song joined the library: it goes to the end of the set list when there is one (without one it plays by date anyway)
export function setListAdd(owner, id) {
  if (Array.isArray(owner.setList) && owner.setList.indexOf(id) < 0) owner.setList.push(id);
}
// A song is leaving the library. Call before removing it from `sessions`. Returns '' when fine, else why it must not go:
// the last song on the set list cannot leave while other songs sit in the library (the page would have nothing to play).
export function setListDrop(owner, id) {
  if (!Array.isArray(owner.setList)) return '';
  const left = owner.setList.filter(function (x) { return String(x) !== id; });
  const others = (Array.isArray(owner.sessions) ? owner.sessions : []).filter(function (s) { return !(s && s.id === id); });
  if (!left.length && others.length) return 'That is the last song on the set list. Put another song on the set list first.';
  if (!left.length) delete owner.setList; else owner.setList = left;
  return '';
}
