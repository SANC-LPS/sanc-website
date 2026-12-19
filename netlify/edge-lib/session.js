// Shared helpers for the tools login (ROADMAP item 13). Runs in Netlify Edge Functions (Deno), and
// in Node 18+ for the checks, so it uses only standard Web APIs. No secret lives in the repo:
// TOOLS_PASSWORD and TOOLS_SESSION_SECRET are set by Abe in Netlify's environment variables.
//
// A session is a cookie "<expiry ms>.<HMAC-SHA256 of the expiry>", signed with TOOLS_SESSION_SECRET.

const enc = new TextEncoder();

export const COOKIE = 'sanc_tools';
export const MAX_AGE = 14 * 24 * 3600; // seconds
export const MIN_PASSWORD = 12;
export const MIN_SECRET = 32;

function b64u(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64u(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

// { password, secret } from the environment, or null when either is missing or too short (fail closed).
export function readConfig(get) {
  const password = String(get('TOOLS_PASSWORD') || '');
  const secret = String(get('TOOLS_SESSION_SECRET') || '');
  if (password.length < MIN_PASSWORD || secret.length < MIN_SECRET) return null;
  return { password: password, secret: secret };
}

export async function makeToken(secret, now) {
  const exp = String(now + MAX_AGE * 1000);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(exp)));
  return exp + '.' + b64u(sig);
}

export async function checkToken(secret, token, now) {
  if (!token || typeof token !== 'string') return false;
  const i = token.indexOf('.');
  if (i < 1) return false;
  const exp = token.slice(0, i);
  if (!/^\d{10,15}$/.test(exp) || Number(exp) <= now) return false;
  let sig;
  try { sig = fromB64u(token.slice(i + 1)); } catch (e) { return false; }
  return crypto.subtle.verify('HMAC', await hmacKey(secret), sig, enc.encode(exp));
}

export function readCookie(header, name) {
  const parts = String(header || '').split(';');
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i].trim();
    if (p.indexOf(name + '=') === 0) return p.slice(name.length + 1);
  }
  return '';
}

// Compare two strings without leaking where they differ: hash both, then compare every byte.
export async function sameSecret(a, b) {
  const ha = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(a))));
  const hb = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(b))));
  let d = 0;
  for (let i = 0; i < ha.length; i++) d |= ha[i] ^ hb[i];
  return d === 0;
}

// Only ever redirect to a path on this site: starts with one "/", no "//", no backslash, no scheme.
export function safeNext(n) {
  if (typeof n !== 'string' || n.length > 300) return '/portal/';
  if (!/^\/[A-Za-z0-9\-._~\/%?=&]*$/.test(n) || n.indexOf('//') >= 0) return '/portal/';
  return n;
}

export function sessionCookie(token) {
  return COOKIE + '=' + token + '; Path=/; Max-Age=' + MAX_AGE + '; HttpOnly; Secure; SameSite=Lax';
}

// A harmless marker (no secret, no session in it) the public pages read to show the admin menu.
// The real session cookie stays HttpOnly; this one only says "someone signed in here".
export function hintCookie() {
  return 'sanc_in=1; Path=/; Max-Age=' + MAX_AGE + '; Secure; SameSite=Lax';
}

export function clearHintCookie() {
  return 'sanc_in=; Path=/; Max-Age=0; Secure; SameSite=Lax';
}

export function clearCookie() {
  return COOKIE + '=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax';
}
