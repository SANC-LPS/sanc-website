// Read-only list of what waits for Abe, for the daily scheduled Claude task (ROADMAP item 23, part A).
//   GET /api/waiting   Authorization: Bearer <ping token made on the Guest artists page>
//   -> { checked, count, items: [{ name, kind, text }] }   (names and kinds only: no email, password or tip link)
// Wrong or missing token: 401. Nothing here can change anything.

import { realStore, listAccounts, waitingList, pingTokenOk } from '../edge-lib/artists.js';

const HEAD = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const out = (status, obj) => new Response(JSON.stringify(obj), { status: status, headers: HEAD });

export async function handle(request, store, now) {
  if (request.method !== 'GET') return out(405, { error: 'Not allowed.' });
  try {
    if (!(await pingTokenOk(store, request.headers.get('authorization')))) return out(401, { error: 'No.' });
    const w = waitingList(await listAccounts(store));
    return out(200, { checked: new Date(now).toISOString(), count: w.length, items: w });
  } catch (e) {
    return out(500, { error: 'Could not read the list.' });
  }
}

export default async (request) => handle(request, await realStore(), Date.now());

export const config = { path: '/api/waiting' };
