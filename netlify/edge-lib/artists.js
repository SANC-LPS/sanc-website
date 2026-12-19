// Artist accounts for the Open Mic sign-up (ROADMAP item 21). Shared by the sign-up function and the dashboard.
//
// Accounts live in Netlify Blobs (a private store), never in the repo: the repo is public. Nothing here sends
// email. A sign-up is a request: status "pending" until Abe approves it on the dashboard, which also adds the artist
// to the collective list (name and date only). The password is kept only as a salted PBKDF2 hash.

export const TERMS_VERSION = '1';

// The words the artist accepts. Plain language, from the "deal in plain words" section of the draft terms.
// Changing any word means a new version number, so each acceptance says exactly which text was accepted.
export const TERMS = [
  'Listening is free. Tips are optional.',
  'Tips go straight to you. You have your own tip link (for example PayPal or Venmo). The SANC site does not collect, hold or split any money.',
  'The 10% is a suggestion, not a requirement. If you are tipped through the SANC site, please consider giving 10% of the value of those tips to the SANC site at the end of each month, as thanks for hosting. Nothing is taken automatically, and nobody is penalised for not giving.',
  'Your music stays yours. You give the SANC site permission to publish the audio you upload, your name and your banner or logo on its BIR Open Mic scene, for as long as you are listed. You can ask for it to be taken down at any time.',
  'You confirm you own or control what you upload.',
  'Nothing goes live until Abe approves your sign-up and you have said yes in writing to being hosted.',
  'We keep your name and email only to review your sign-up and contact you about it. You can ask Abe to delete them.'
];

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
  return { name: name, email: email, password: password };
}

// The store is { get(key) -> object|null, set(key, obj), del(key), list(prefix) -> [keys] }. The real one wraps Netlify Blobs.
export async function realStore() {
  const { getStore } = await import('@netlify/blobs');
  const s = getStore({ name: 'artists', consistency: 'strong' });
  return {
    get: async function (k) { return (await s.get(k, { type: 'json' })) || null; },
    set: async function (k, v) { await s.setJSON(k, v); },
    del: async function (k) { await s.delete(k); },
    list: async function (prefix) { const r = await s.list({ prefix: prefix }); return (r.blobs || []).map(function (x) { return x.key; }); }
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
    terms: { version: TERMS_VERSION, hash: await termsHash(), acceptedAt: new Date(now).toISOString() }
  });
  return { ok: true };
}

// What the dashboard sees: never the password.
export async function listAccounts(store) {
  const keys = await store.list(ACCOUNT_PREFIX);
  const out = [];
  for (const k of keys) {
    const a = await store.get(k);
    if (a) out.push({ key: k, name: a.name, email: a.email, status: a.status, createdAt: a.createdAt, termsVersion: a.terms && a.terms.version, termsAcceptedAt: a.terms && a.terms.acceptedAt, collectiveId: a.collectiveId || '' });
  }
  out.sort(function (x, y) { return x.createdAt < y.createdAt ? 1 : -1; });
  return out;
}
