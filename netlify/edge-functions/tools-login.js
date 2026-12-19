// POST /api/tools-login  checks the password and sets the session cookie.
// POST /api/tools-logout clears it. Secrets come from Netlify environment variables only.

import { readConfig, makeToken, sameSecret, safeNext, sessionCookie, clearCookie, hintCookie, clearHintCookie } from '../edge-lib/session.js';

const NO_STORE = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

function redirect(to, extra) {
  const headers = new Headers(Object.assign({ Location: to }, NO_STORE));
  (extra || []).forEach(function (c) { headers.append('Set-Cookie', c); });
  return new Response(null, { status: 303, headers: headers });
}

function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true; // some browsers omit it on same-site form posts
  return origin === new URL(request.url).origin;
}

export default async (request) => {
  const url = new URL(request.url);
  if (request.method !== 'POST' || !sameOrigin(request)) {
    return new Response('Not allowed', { status: 405, headers: Object.assign({ Allow: 'POST' }, NO_STORE) });
  }
  if (url.pathname === '/api/tools-logout') {
    return redirect('/login/', [clearCookie(), clearHintCookie()]);
  }
  const cfg = readConfig(function (k) { return Netlify.env.get(k); });
  if (!cfg) {
    return new Response('The tools login is not set up yet. Set TOOLS_PASSWORD and TOOLS_SESSION_SECRET in the Netlify environment variables.', {
      status: 503,
      headers: Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, NO_STORE)
    });
  }
  let form;
  try { form = await request.formData(); } catch (e) { return redirect('/login/?error=1'); }
  const next = safeNext(String(form.get('next') || ''));
  if (await sameSecret(String(form.get('password') || ''), cfg.password)) {
    return redirect(next, [sessionCookie(await makeToken(cfg.secret, Date.now())), hintCookie()]);
  }
  await new Promise(function (r) { setTimeout(r, 1000); }); // slows guessing down
  return redirect('/login/?error=1&next=' + encodeURIComponent(next));
};

export const config = { path: ['/api/tools-login', '/api/tools-logout'] };
