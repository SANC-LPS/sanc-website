// Read-only list of what waits for Abe, for the scheduled Claude task that pings him (ROADMAP item 23, part A).
//   GET /api/waiting   Authorization: Bearer <ping token made on the Guest artists page>
//   -> { checked, count, items: [{ name, kind, text, at }] }   (names and kinds only: no email, password or tip link)
//   GET /api/waiting?since=75  adds newCount and newItems: the items whose `at` is within the last 75 minutes (1 to 1440),
//   so an hourly check tells Abe only what is new. An item with no `at` is never new.
// Wrong or missing token: 401. Nothing here can change anything.

import { realStore, listAccounts, waitingList, pingTokenOk } from '../edge-lib/artists.js';

const HEAD = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const out = (status, obj) => new Response(JSON.stringify(obj), { status: status, headers: HEAD });

export async function handle(request, store, now) {
  if (request.method !== 'GET') return out(405, { error: 'Not allowed.' });
  try {
    if (!(await pingTokenOk(store, request.headers.get('authorization')))) return out(401, { error: 'No.' });
    const w = waitingList(await listAccounts(store));
    const res = { checked: new Date(now).toISOString(), count: w.length, items: w };
    const m = /^\d{1,4}$/.exec(new URL(request.url).searchParams.get('since') || '');
    if (m && +m[0] >= 1 && +m[0] <= 1440) {
      const from = now - +m[0] * 60000;
      res.newItems = w.filter(function (x) { const t = Date.parse(x.at); return t > 0 && t >= from && t <= now; });
      res.newCount = res.newItems.length;
    }
    return out(200, res);
  } catch (e) {
    return out(500, { error: 'Could not read the list.' });
  }
}

export default async (request) => handle(request, await realStore(), Date.now());

export const config = { path: '/api/waiting' };
