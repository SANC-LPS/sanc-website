// Artist accounts for the Open Mic sign-up (ROADMAP item 21). Shared by the sign-up function and the dashboard.
//
// Accounts live in Netlify Blobs (a private store), never in the repo: the repo is public. Nothing here sends
// email. A sign-up is a request: status "pending" until Abe approves it on the dashboard, which also adds the artist
// to the collective list (name and date only). The password is kept only as a salted PBKDF2 hash.

export const TERMS_VERSION = '10';

// The words the artist accepts. Plain language, from the "deal in plain words" section of the draft terms.
// Changing any word means a new version number, so each acceptance says exactly which text was accepted.
export const TERMS = [
  'Listening is free. Tips are optional.',
  'Tips go straight to you. You have your own tip link (for example PayPal or Venmo). The SANC site does not collect, hold or split any money. Before your first set goes live, Abe will send you a small amount through your tip link and confirm with you privately that it is yours. Once approved, your tip link is locked; to change it, send Abe a request.',
  'Hosting options and sharing: the BIR Open Mic and its embed tool are open only to current members of the Biblical indie rock collective who have affirmed the Sower Project\'s confession, and they are shared by every member, Abe included. Your songs can play (1) on the BIR Open Mic on the SANC site, (2) in an embed on another collective member\'s site, and (3) in an embed on your own site, where your music is front and center and you are the host; anyone else who plays there, including SANC, is a guest artist on your site.',
  'Your music stays yours. You give the SANC site permission to publish the audio you upload, your name and your banner or logo on the BIR Open Mic and in its embeds on other members\' sites, for as long as you are listed. You can ask for it to be taken down at any time.',
  'Your songs are kept private. The audio is stored in private storage, not in a public place, and your songs play only through the BIR Open Mic on the SANC site and in its embeds. There is no download button, and the listening links stop working after a few hours. This makes casual downloading and linking to your files from other sites hard, but it does not stop someone determined: a person with some technical skill can still fetch the audio, and anything that can be played can be recorded. We cannot promise a song can never be copied.',
  'You upload only your own original music that you have the rights to, and you keep all those rights. The BIR Open Mic is meant for unreleased songs, and a live version of a song you have the rights to is also fine. No covers and no samples of other people\'s recordings.',
  'Nothing goes live until Abe approves it. He approves your sign-up and publishes your first set, and he will email you when you are approved and again when you are live. After that, you can change your room and performer and remove your own songs at any time on your own. New songs, changes to your banner name, line or button text, and any change to your tip link are reviewed by Abe before they go live. Please allow up to 48 hours for him to get to a request; he is usually faster.',
  'Abe hosts the BIR Open Mic tool and, for now, is its sole moderator. He decides whether a song, a profile or any other upload is unsuitable or out of line with the collective\'s confession, and he can hide or remove it at any time.',
  'We count plays and taps on the tip button for each artist and each site, nothing else: no names, no listener details and no tip amounts. The counts are not secret: anyone can ask Abe for them and he will share them.',
  'We keep your name and email only to review your sign-up and contact you about it. You can ask Abe to delete them.'
];

const enc = new TextEncoder();
export function toHex(buf) {
  return Array.from(new Uint8Array(buf)).map(function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
}
function toB64(buf) { return Buffer.from(new Uint8Array(buf)).toString('base64'); }

export async function sha256Hex(text) {
  return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}

export async function termsHash() { return sha256Hex(TERMS_VERSION + '\n' + TERMS.join('\n')); }

export function normEmail(e) { return String(e || '').trim().toLowerCase(); }

export async function hashPassword(password, saltBytes) {
  const salt = saltBytes || crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const iter = 150000;
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iter }, key, 256);
  return { salt: toB64(salt), hash: toB64(bits), iter: iter, alg: 'pbkdf2-sha256' };
}

// Returns { error } or { name, email, password }
export function validateSignup(b) {
  const name = String((b && b.name) || '').trim();
  const email = normEmail(b && b.email);
  const password = String((b && b.password) || '');
  if (!name || name.length > 40) return { error: 'Enter your artist name (1 to 40 characters).' };
  if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(email) || email.length > 120) return { error: 'Enter a valid email address.' };
  if (password.length < 12) return { error: 'Choose a password of at least 12 characters.' };
  if (password.length > 200) return { error: 'That password is too long (200 characters at most).' };
  if (!b || b.acceptTerms !== true || String(b.termsVersion) !== TERMS_VERSION) return { error: 'You need to read and accept the terms first.' };
  const lk = validateLinks(b.links); // optional: up to 3 links the artist wants shown once they are live (Abe checks them at approval)
  if (lk.error) return { error: lk.error };
  return { name: name, email: email, password: password, links: lk.links };
}

// The store is { get(key) -> object|null, set(key, obj), del(key), list(prefix) -> [keys], getRaw(key) -> Buffer|null, setRaw(key, buffer) }. The real one wraps Netlify Blobs.
export async function realStore() {
  const { getStore } = await import('@netlify/blobs');
  const s = getStore({ name: 'artists', consistency: 'strong' });
  return {
    get: async function (k) { return (await s.get(k, { type: 'json' })) || null; },
    set: async function (k, v) { await s.setJSON(k, v); },
    del: async function (k) { await s.delete(k); },
    list: async function (prefix) { const r = await s.list({ prefix: prefix }); return (r.blobs || []).map(function (x) { return x.key; }); },
    getRaw: async function (k) { const r = await s.get(k, { type: 'arrayBuffer' }); return r ? Buffer.from(r) : null; },
    setRaw: async function (k, buf) { await s.set(k, buf); }
  };
}

export const SETTINGS_KEY = 'settings';
export const ACCOUNT_PREFIX = 'account/';
export const MAX_ACCOUNTS = 200; // a flood stops here; Abe sees the list and clears it

export async function signupOpen(store) {
  const s = await store.get(SETTINGS_KEY);
  return !!(s && s.signupOpen === true);
}

export async function createAccount(store, v, now) {
  const key = ACCOUNT_PREFIX + await sha256Hex(v.email);
  if (await store.get(key)) return { ok: true, duplicate: true }; // look the same to the caller: no email lookup
  const existing = await store.list(ACCOUNT_PREFIX);
  if (existing.length >= MAX_ACCOUNTS) return { error: 'Sign-up is full right now. Please try again later.' };
  const pw = await hashPassword(v.password);
  await store.set(key, {
    name: v.name, email: v.email, password: pw, status: 'pending',
    createdAt: new Date(now).toISOString(),
    terms: { version: TERMS_VERSION, hash: await termsHash(), acceptedAt: new Date(now).toISOString() },
    signupLinks: v.links || []
  });
  return { ok: true };
}

// What the dashboard sees: never the password.
export async function listAccounts(store) {
  const keys = await store.list(ACCOUNT_PREFIX);
  const out = [];
  for (const k of keys) {
    const a = await store.get(k);
    if (a) out.push({ key: k, name: a.name, email: a.email, status: a.status, createdAt: a.createdAt, termsVersion: a.terms && a.terms.version, termsAcceptedAt: a.terms && a.terms.acceptedAt, collectiveId: a.collectiveId || '', published: a.published === true, profile: a.profile || null, songs: (a.songs || []).map(function (x) { return { id: x.id, title: x.title, date: x.date, size: x.size, ext: x.ext, seconds: x.seconds || 0, pending: x.pending === true, addedAt: x.addedAt || 0 }; }), readyAt: a.readyAt || 0, request: a.request || null, siteRequest: a.siteRequest || null, site: a.site || '', tipVerified: a.tipVerified === true, signupLinks: a.signupLinks || [] });
  }
  out.sort(function (x, y) { return x.createdAt < y.createdAt ? 1 : -1; });
  return out;
}

// What is waiting for Abe, from the dashboard's account list. Names the artist and the kind of action only: no email,
// password or tip link ever goes in here (the list also feeds the admin menu count).
// Each item carries `at`, the ISO time it appeared ('' when the record has no time, e.g. a song added before this field
// existed), so the hourly check can report only what is new (see waiting.mjs).
function isoAt(v) {
  if (typeof v === 'number' && v > 0) return new Date(v).toISOString();
  return typeof v === 'string' ? v : '';
}
export function waitingList(accounts) {
  const out = [];
  (accounts || []).forEach(function (a) {
    if (a.status !== 'approved') { out.push({ name: a.name, kind: 'signup', text: 'New sign-up waiting for approval', at: isoAt(a.createdAt) }); return; }
    if (!a.published) { if (a.readyAt) out.push({ name: a.name, kind: 'review', text: 'Sent their first set for your review', at: isoAt(a.readyAt) }); return; }
    const pend = (a.songs || []).filter(function (x) { return x.pending === true; });
    const n = pend.length;
    if (n) {
      const newest = pend.reduce(function (m, x) { return Math.max(m, Number(x.addedAt) || 0); }, 0);
      out.push({ name: a.name, kind: 'song', text: n + (n === 1 ? ' new song' : ' new songs') + ' waiting for you to listen', at: isoAt(newest) });
    }
    if (a.request) out.push({ name: a.name, kind: 'request', text: 'Asked to change their banner text, links or tip link', at: isoAt(a.request.at) });
    if (a.siteRequest) out.push({ name: a.name, kind: 'site', text: 'Asked to show the embed on their website', at: isoAt(a.siteRequest.at) });
  });
  return out;
}

// ---- the daily ping to Abe in Claude (ROADMAP item 23, part A) ----------------------------------------------------
// A read-only token lets a scheduled Claude task read the waiting list (names and kinds only) at /api/waiting. Abe makes
// it on the Guest artists page; the page shows it once, the store keeps only its SHA-256 hash.
export const PING_KEY = 'pingToken';
export async function makePingToken(store, now) {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  const token = 'sanc_ping_' + toHex(b);
  await store.set(PING_KEY, { hash: await sha256Hex(token), createdAt: new Date(now).toISOString() });
  return token;
}
export async function pingTokenOk(store, header) {
  const m = /^Bearer ([A-Za-z0-9_]{20,120})$/.exec(String(header || '').trim());
  if (!m) return false;
  const rec = await store.get(PING_KEY);
  if (!rec || !rec.hash) return false;
  const h = await sha256Hex(m[1]);
  if (h.length !== rec.hash.length) return false;
  let d = 0;
  for (let i = 0; i < h.length; i++) d |= h.charCodeAt(i) ^ rec.hash.charCodeAt(i);
  return d === 0;
}

// ---- artist sign-in (step 2) -------------------------------------------------------------------------------------

export const ARTIST_COOKIE = 'sanc_artist';
export const ARTIST_MAX_AGE = 7 * 24 * 3600; // seconds
export const MAX_SONGS = 20; // a safety ceiling for the repo; the real guide is the set length below
export const SET_MINUTES = 60; // a coffee-shop set; the artist is told, nothing is blocked
export const MAX_SONG_BYTES = 150 * 1000 * 1000; // a one-hour set is about 58 MB at 128 kbps; this leaves room for better quality
export const MAX_PIECES = 72; // about MAX_SONG_BYTES / MAX_CHUNK_BYTES
export const MAX_CHUNK_BYTES = 2 * 1024 * 1024; // the page cuts every song into pieces of exactly this size (the last is shorter)
const SCENES = ['street', 'coffee', 'church'];
const PERFORMERS = ['punk', 'emo', 'skater', 'metal'];

function b64u(bytes) { return Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function fromB64u(str) { return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/'), 'base64'); }
function hkey(secret) { return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); }

// cookie value: <account key>.<expiry ms>.<HMAC of "artist|key|expiry">, signed with TOOLS_SESSION_SECRET (32+ chars)
export async function makeArtistToken(secret, accountKey, now) {
  const k = b64u(enc.encode(accountKey));
  const exp = String(now + ARTIST_MAX_AGE * 1000);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hkey(secret), enc.encode('artist|' + k + '|' + exp)));
  return k + '.' + exp + '.' + b64u(sig);
}

// returns the account key, or '' when the cookie is missing, forged or expired
export async function readArtistToken(secret, token, now) {
  if (!secret || secret.length < 32 || !token || typeof token !== 'string') return '';
  const parts = token.split('.');
  if (parts.length !== 3 || !/^\d{10,15}$/.test(parts[1]) || Number(parts[1]) <= now) return '';
  try {
    const ok = await crypto.subtle.verify('HMAC', await hkey(secret), fromB64u(parts[2]), enc.encode('artist|' + parts[0] + '|' + parts[1]));
    if (!ok) return '';
    const key = fromB64u(parts[0]).toString('utf8');
    return /^account\/[0-9a-f]{64}$/.test(key) ? key : '';
  } catch (e) { return ''; }
}

export function artistCookie(token) { return ARTIST_COOKIE + '=' + token + '; Path=/; Max-Age=' + ARTIST_MAX_AGE + '; HttpOnly; Secure; SameSite=Lax'; }
export function clearArtistCookie() { return ARTIST_COOKIE + '=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax'; }

export async function verifyPassword(password, rec) {
  if (!rec || !rec.salt || !rec.hash) return false;
  const again = await hashPassword(String(password), new Uint8Array(Buffer.from(rec.salt, 'base64')));
  const a = Buffer.from(again.hash, 'base64'), b = Buffer.from(rec.hash, 'base64');
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

export const LOCK_AFTER = 5;      // failed sign-ins
export const LOCK_MS = 15 * 60 * 1000;

// What the artist (and Abe) see of an account: never the password hash.
export function publicAccount(a) {
  return {
    name: a.name, status: a.status, published: a.published === true,
    profile: a.profile || { name: a.name, tipUrl: '', tipLabel: '', scene: 'street', performer: 'punk', line: '', links: a.signupLinks || [] },
    ready: !!a.readyAt,
    request: a.request || null,
    collectiveId: a.collectiveId || '', site: a.site || '', siteRequest: a.siteRequest || null, // site = the address Abe allowed to show the embed
    setList: Array.isArray(a.setList) ? a.setList.slice() : null, // ids playing, in order; null = every live song, newest first
    songs: (a.songs || []).map(function (x) { return { id: x.id, title: x.title, date: x.date, size: x.size, ext: x.ext, seconds: x.seconds || 0, pending: x.pending === true }; })
  };
}

// Up to three extra links an artist shows when they are on stage: { label (1 to 30 characters), url (https) }. A row with
// both blank is dropped. Same rules as lib/tipjar.js parseLinks, which checks them again at build time.
export const MAX_LINKS = 3;
export function validateLinks(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const out = [];
  for (let n = 0; n < list.length; n++) {
    const label = String((list[n] && list[n].label) || '').trim();
    const url = String((list[n] && list[n].url) || '').trim();
    if (!label && !url) continue;
    if (!label || label.length > 30) return { error: 'Link ' + (n + 1) + ' needs a label of 1 to 30 characters.' };
    if (url.length > 300 || !/^https:\/\/[^\s"'<>]+$/.test(url)) return { error: 'Link ' + (n + 1) + ' must be a web address that starts with https://' };
    out.push({ label: label, url: url });
  }
  if (out.length > MAX_LINKS) return { error: 'You can add up to ' + MAX_LINKS + ' links.' };
  return { links: out };
}

export function validateProfile(b) {
  const i = b || {};
  const name = String(i.name || '').trim();
  const tipUrl = String(i.tipUrl || '').trim();
  const tipLabel = String(i.tipLabel || '').trim();
  const scene = String(i.scene || '').trim() || 'street';
  const performer = String(i.performer || '').trim() || 'punk';
  const line = String(i.line || '').trim();
  if (!name || name.length > 40) return { error: 'Enter the name for your banner (1 to 40 characters).' };
  if (tipUrl && !/^https:\/\/[^\s"'<>]+$/.test(tipUrl)) return { error: 'Your tip link must start with https://' };
  if (tipLabel.length > 40) return { error: 'The tip button text is over 40 characters.' };
  if (line.length > 200) return { error: 'The line under the heading is over 200 characters.' };
  if (SCENES.indexOf(scene) < 0) return { error: 'Pick a room from the list.' };
  if (PERFORMERS.indexOf(performer) < 0) return { error: 'Pick a performer from the list.' };
  const lk = validateLinks(i.links);
  if (lk.error) return { error: lk.error };
  return { profile: { name: name, tipUrl: tipUrl, tipLabel: tipLabel, scene: scene, performer: performer, line: line, links: lk.links } };
}

// Is this really an audio file? Checks the first bytes for mp3, m4a, ogg or wav. Returns the extension or ''.
export function sniffAudio(buf) {
  if (!buf || buf.length < 12) return '';
  if (buf.slice(0, 3).toString('latin1') === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return 'mp3';
  if (buf.slice(4, 8).toString('latin1') === 'ftyp') return 'm4a';
  if (buf.slice(0, 4).toString('latin1') === 'OggS') return 'ogg';
  if (buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WAVE') return 'wav';
  return '';
}
