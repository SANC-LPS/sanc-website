// Traffic dashboard back end (the /portal/traffic/ page talks to this).
//   GET /api/tools-traffic?days=30  -> { from, to, days, rows: [{ host, artist, plays, tips }] }
// Signed-in tools session only (same cookie check as the other dashboard functions). Read only.

import { readConfig, checkToken, readCookie } from '../edge-lib/session.js';
import { summarise, realTrafficStore } from '../edge-lib/traffic.js';

const HEAD = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const json = (status, body) => new Response(JSON.stringify(body), { status: status, headers: HEAD });

export async function handle(request, env, store, now) {
  const cfg = readConfig(function (k) { return env[k]; });
  const token = readCookie(request.headers.get('cookie'), 'sanc_tools');
  if (!(await checkToken(cfg.secret, token, now))) return json(401, { error: 'Signed out. Sign in again.' });
  if (request.method !== 'GET') return json(405, { error: 'Not allowed.' });
  const days = parseInt(new URL(request.url).searchParams.get('days') || '30', 10);
  return json(200, await summarise(store, days, now));
}

export default async (request) => {
  const env = {
    TOOLS_PASSWORD: Netlify.env.get('TOOLS_PASSWORD'),
    TOOLS_SESSION_SECRET: Netlify.env.get('TOOLS_SESSION_SECRET')
  };
  return handle(request, env, await realTrafficStore(), Date.now());
};

export const config = { path: '/api/tools-traffic' };
