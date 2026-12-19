// Public sign-up for the Open Mic collective (the /join/ page talks to this). ROADMAP item 21.
//   GET  /api/artist-signup  -> { open, version, terms }   (what the page shows)
//   POST /api/artist-signup  -> { name, email, password, acceptTerms, termsVersion, website }
// Closed unless Abe opens it on the dashboard. A sign-up is only a request (status pending); nothing goes live from here.
// The account is stored in Netlify Blobs, never in the repo. No email is sent.

import { TERMS, TERMS_VERSION, validateSignup, createAccount, signupOpen, realStore } from '../edge-lib/artists.js';

const HEAD = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
function json(status, body) { return new Response(JSON.stringify(body), { status: status, headers: HEAD }); }

function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  return origin === new URL(request.url).origin;
}

export async function handle(request, store, now) {
  if (!sameOrigin(request)) return json(403, { error: 'Not allowed.' });
  try {
    const open = await signupOpen(store);
    if (request.method === 'GET') return json(200, { open: open, version: TERMS_VERSION, terms: TERMS });
    if (request.method !== 'POST') return json(405, { error: 'Not allowed.' });
    if (!open) return json(403, { error: 'Sign-up is not open yet.' });
    if (!/^application\/json/i.test(request.headers.get('content-type') || '')) return json(415, { error: 'Send JSON.' });
    let body;
    try { body = await request.json(); } catch (e) { return json(400, { error: 'That did not arrive in one piece. Try again.' }); }
    if (body && body.website) return json(200, { ok: true }); // hidden field only bots fill in: pretend it worked
    const v = validateSignup(body);
    if (v.error) return json(400, { error: v.error });
    const res = await createAccount(store, v, now);
    if (res.error) return json(503, { error: res.error });
    return json(200, { ok: true });
  } catch (e) {
    return json(500, { error: 'Something went wrong on our side. Please try again in a minute.' });
  }
}

export default async (request) => handle(request, await realStore(), Date.now());

export const config = { path: '/api/artist-signup' };
