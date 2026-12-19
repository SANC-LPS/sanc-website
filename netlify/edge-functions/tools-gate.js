// Puts the private tools behind the login (ROADMAP item 13): /admin/, /studio/, /lyric-video/ and /portal/,
// and every file under them. Without a valid session cookie the visitor is sent to /login/.
// If the login is not configured (TOOLS_PASSWORD / TOOLS_SESSION_SECRET missing or too short) it fails
// closed: nothing under these paths is served.

import { COOKIE, readConfig, checkToken, readCookie } from '../edge-lib/session.js';

const NO_STORE = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

export default async (request, context) => {
  const cfg = readConfig(function (k) { return Netlify.env.get(k); });
  if (!cfg) {
    return new Response('The tools login is not set up yet. Set TOOLS_PASSWORD and TOOLS_SESSION_SECRET in the Netlify environment variables.', {
      status: 503,
      headers: Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, NO_STORE)
    });
  }
  const url = new URL(request.url);
  const token = readCookie(request.headers.get('cookie'), COOKIE);
  if (await checkToken(cfg.secret, token, Date.now())) {
    const res = await context.next();
    Object.keys(NO_STORE).forEach(function (h) { res.headers.set(h, NO_STORE[h]); });
    return res;
  }
  return new Response(null, {
    status: 302,
    headers: Object.assign({ Location: '/login/?next=' + encodeURIComponent(url.pathname + url.search) }, NO_STORE)
  });
};

export const config = {
  path: ['/admin', '/admin/*', '/studio', '/studio/*', '/lyric-video', '/lyric-video/*', '/portal', '/portal/*']
};
