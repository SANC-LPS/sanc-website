// Signed-in artist API (the /artist/ page talks to this). ROADMAP item 21, step 2.
//   GET  /api/artist                -> { signedIn, ... } the artist's own account (never the password)
//   POST /api/artist  { action: "login", email, password } / { action: "logout" }
//                     { action: "profile", name, tipUrl, tipLabel, scene, performer, line }
//                     { action: "song-chunk", uploadId, index, data }       one piece (up to 3 MB) of a song
//                     { action: "song-finish", uploadId, count, title, date } puts the pieces together
//                     { action: "song-delete", id }
//                     { action: "site-request", site }  asks Abe to let the embed show on the artist's own site (waits for him)
//                     { action: "setlist", ids }   the ordered pick of live songs that play on the page (goes live on its own)
// Before Abe publishes an artist, everything they save stays private in Netlify Blobs. Once published, only these go live on
// their own, each as one commit to main touching just their own guest entry and audio files: the room and performer, and
// removing one of their songs. Everything else waits for Abe (Abe's decision, 2026-12-19): a new song stays private until he
// listens and publishes it, and a change to the banner name, line, button text, tip link or links is kept as a request (acct.request)
// while the live values stay as approved; the tip link is checked by a small test payment before the first publish. Abe
// moderates from the dashboard. Only an approved artist can save a profile or songs, so an unvetted sign-up cannot fill the store.

import {
  verifyPassword, makeArtistToken, readArtistToken, artistCookie, clearArtistCookie, publicAccount, validateProfile, sniffAudio,
  sha256Hex, normEmail, ACCOUNT_PREFIX, MAX_SONGS, SET_MINUTES, MAX_SONG_BYTES, MAX_CHUNK_BYTES, MAX_PIECES, LOCK_AFTER, LOCK_MS, ARTIST_COOKIE, realStore
} from '../edge-lib/artists.js';
import { readCookie } from '../edge-lib/session.js';
import { commitChange } from './tools-tipjar.mjs';
import { cleanSite } from './tools-guests.mjs';
import { delAudio, putPiece, finishPieces, dropPieces, realAudioStore, sessionKey, setListIds, pickSetList, setListDrop } from '../edge-lib/audio.js';

const HEAD = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
function json(status, body, extra) { return new Response(JSON.stringify(body), { status: status, headers: Object.assign({}, HEAD, extra || {}) }); }
function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  return origin === new URL(request.url).origin;
}
function isDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)); }
export function audioKey(acctKey, id) { return 'audio/' + acctKey.slice('account/'.length) + '/' + id; }
function chunkKey(acctKey, upload, i) { return 'chunk/' + acctKey.slice('account/'.length) + '/' + upload + '/' + i; }

function userErr(status, message) { return Object.assign(new Error(message), { status: status, user: true }); }

// One commit that changes only this artist's guest entry (and their own audio). Abe's hide setting is never touched.
async function liveEdit(env, acct, mutate, message) {
  const token = String(env.TOOLS_GITHUB_TOKEN || '').trim();
  if (!token) throw userErr(503, 'Saving to the live site is not set up yet. Tell Abe.');
  return commitChange(token, async function (site, head) {
    const list = (site.tipJar && Array.isArray(site.tipJar.guests)) ? site.tipJar.guests : [];
    const g = list.find(function (x) { return String(x.collectiveId) === acct.collectiveId; });
    if (!g) throw userErr(409, 'You are not on the BIR Open Mic any more. Ask Abe.');
    g.sessions = Array.isArray(g.sessions) ? g.sessions : [];
    const plan = (await mutate(g, head, token)) || {};
    plan.site = site;
    return plan;
  }, function () { return message; });
}

export async function handle(request, env, now, store, delay, audioStore) {
  if (!sameOrigin(request)) return json(403, { error: 'Not allowed.' });
  const secret = String(env.TOOLS_SESSION_SECRET || '');
  if (secret.length < 32) return json(503, { error: 'Artist sign-in is not set up yet.' });
  const wait = delay || function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  try {
    const cookie = readCookie(request.headers.get('cookie'), ARTIST_COOKIE);
    const key = await readArtistToken(secret, cookie, now);
    let acct = key ? await store.get(key) : null;

    if (request.method === 'GET') {
      if (!acct) return json(200, { signedIn: false });
      return json(200, Object.assign({ signedIn: true }, publicAccount(acct), { limits: { songs: MAX_SONGS, minutes: SET_MINUTES, bytes: MAX_SONG_BYTES, chunk: MAX_CHUNK_BYTES } }));
    }
    if (request.method !== 'POST') return json(405, { error: 'Not allowed.' });
    if (!/^application\/json/i.test(request.headers.get('content-type') || '')) return json(415, { error: 'Send JSON.' });
    let b;
    try { b = await request.json(); } catch (e) { return json(400, { error: 'That did not arrive in one piece. Try again.' }); }

    if (b.action === 'login') {
      const email = normEmail(b.email);
      const k = ACCOUNT_PREFIX + await sha256Hex(email);
      const a = await store.get(k);
      const bad = async function () { await wait(1000); return json(401, { error: 'That email and password do not match.' }); };
      if (!a) { await verifyPassword(String(b.password || ''), { salt: 'AAAAAAAAAAAAAAAAAAAAAA==', hash: 'AAAA' }); return bad(); } // same work whether or not the account exists
      if (a.lockedUntil && a.lockedUntil > now) return json(429, { error: 'Too many wrong tries. Wait 15 minutes and try again.' });
      if (!(await verifyPassword(String(b.password || ''), a.password))) {
        a.fails = (a.fails || 0) + 1;
        if (a.fails >= LOCK_AFTER) { a.lockedUntil = now + LOCK_MS; a.fails = 0; }
        await store.set(k, a);
        return bad();
      }
      if (a.fails || a.lockedUntil) { a.fails = 0; a.lockedUntil = 0; await store.set(k, a); }
      return json(200, Object.assign({ ok: true, signedIn: true }, publicAccount(a), { limits: { songs: MAX_SONGS, minutes: SET_MINUTES, bytes: MAX_SONG_BYTES, chunk: MAX_CHUNK_BYTES } }),
        { 'Set-Cookie': artistCookie(await makeArtistToken(secret, k, now)) });
    }
    if (b.action === 'logout') return json(200, { ok: true, signedIn: false }, { 'Set-Cookie': clearArtistCookie() });

    if (!acct) return json(401, { error: 'Signed out. Sign in again.', signedOut: true });
    if (acct.status !== 'approved') return json(403, { error: 'Abe has not approved your sign-up yet. You can save your profile and songs once he has.' });

    if (b.action === 'profile') {
      const v = validateProfile(b);
      if (v.error) return json(400, { error: v.error });
      if (acct.published) {
        // Once live, only the room and performer change on their own. Any text (banner name, line, button text) and the tip link
        // wait for Abe: they are kept as a request, and the live values stay as he approved them.
        const pr = v.profile, cur = acct.profile || {};
        if (!pr.tipUrl) return json(400, { error: 'Your live page needs a tip link that starts with https://' });
        if (pr.scene !== cur.scene || pr.performer !== cur.performer) {
          await liveEdit(env, acct, function (g) { Object.assign(g, { scene: pr.scene, performer: pr.performer }); }, 'Artist update: ' + acct.name + ' changed their room or performer (from /artist/)');
          acct.profile = Object.assign({}, cur, { scene: pr.scene, performer: pr.performer });
        }
        const asked = ['name', 'tipUrl', 'tipLabel', 'line'].some(function (f) { return String(pr[f] || '') !== String(cur[f] || ''); }) ||
          JSON.stringify(pr.links || []) !== JSON.stringify(cur.links || []);
        if (asked) acct.request = { name: pr.name, tipUrl: pr.tipUrl, tipLabel: pr.tipLabel, line: pr.line, links: pr.links, at: now };
        else delete acct.request;
        await store.set(key, acct);
        return json(200, Object.assign({ ok: true, signedIn: true, requested: asked }, publicAccount(acct)));
      }
      acct.profile = v.profile;
      await store.set(key, acct);
      return json(200, Object.assign({ ok: true, signedIn: true }, publicAccount(acct)));
    }

    if (b.action === 'song-chunk') {
      const upload = String(b.uploadId || '');
      const idx = Number(b.index);
      const data = String(b.data || '');
      if (!/^[a-f0-9]{16}$/.test(upload) || !Number.isInteger(idx) || idx < 0 || idx >= MAX_PIECES) return json(400, { error: 'That upload piece was not valid. Start the song again.' });
      if (!/^[A-Za-z0-9+\/]+={0,2}$/.test(data) || data.length < 8) return json(400, { error: 'That upload piece did not arrive. Try again.' });
      if ((acct.songs || []).length >= MAX_SONGS) return json(400, { error: 'You have the most songs allowed (' + MAX_SONGS + '). Delete one to add another.' });
      const bad = await putPiece(audioStore || await realAudioStore(), upload, idx, Buffer.from(data, 'base64'), b.last === true);
      if (bad) return json(400, { error: bad });
      return json(200, { ok: true });
    }

    if (b.action === 'song-finish') {
      const upload = String(b.uploadId || '');
      const count = Number(b.count);
      const title = String(b.title || '').trim();
      const date = String(b.date || '').trim();
      const today = new Date(now).toISOString().slice(0, 10);
      if (!/^[a-f0-9]{16}$/.test(upload) || !Number.isInteger(count) || count < 1 || count > MAX_PIECES) return json(400, { error: 'That upload was not valid. Start the song again.' });
      if (!title || title.length > 100) return json(400, { error: 'Give the song a title of 1 to 100 characters.' });
      if (!isDate(date)) return json(400, { error: 'The date must look like 2026-12-18.' });
      if (date > today) return json(400, { error: 'The date is in the future. Use the day you recorded it.' });
      acct.songs = acct.songs || [];
      if (acct.songs.length >= MAX_SONGS) return json(400, { error: 'You have the most songs allowed (' + MAX_SONGS + ').' });
      // The pieces were written straight into private storage as they arrived (not playable until Abe publishes the song).
      const astore = audioStore || await realAudioStore();
      const id = upload;
      const done = await finishPieces(astore, id, count, sniffAudio, MAX_SONG_BYTES, false);
      if (done.error) { await dropPieces(astore, id, count); return json(400, { error: done.error }); }
      const ext = done.ext;
      const secs = Math.round(Number(b.seconds));
      const seconds = secs > 0 && secs <= 86400 ? secs : 0; // measured by the artist's browser; a guide only
      const entry = { id: id, title: title, date: date, size: done.size, ext: ext, seconds: seconds, addedAt: now };
      if (acct.published) entry.pending = true; // after going live, a new song waits for Abe to listen and publish it
      acct.songs.push(entry);
      await store.set(key, acct);
      return json(200, Object.assign({ ok: true, signedIn: true }, publicAccount(acct)));
    }

    if (b.action === 'song-delete') {
      const id = String(b.id || '');
      const i = (acct.songs || []).findIndex(function (x) { return x.id === id; });
      if (i < 0) return json(404, { error: 'That song is already gone.' });
      if (acct.published && !acct.songs[i].pending) {
        const file = String(acct.songs[i].file || '');
        await liveEdit(env, acct, function (g) {
          const k = g.sessions.findIndex(function (x) { return sessionKey(x) === file; });
          if (k < 0) return {}; // Abe already removed it
          if (g.sessions.length < 2) throw userErr(400, 'Keep at least one song on your page. Add another before deleting this one.');
          const why = g.sessions[k].id ? setListDrop(g, String(g.sessions[k].id)) : '';
          if (why) throw userErr(400, why);
          g.sessions.splice(k, 1);
          acct.setList = Array.isArray(g.setList) ? g.setList.slice() : undefined;
          return file.indexOf('private:') === 0 ? {} : { remove: [file.slice(1)] }; // a protected song has no file in the repo
        }, 'Artist update: ' + acct.name + ' removed a song (from /artist/)');
        if (file.indexOf('private:') === 0) { try { await delAudio(audioStore || await realAudioStore(), file.slice(8)); } catch (e) { /* the page change is done */ } }
      }
      acct.songs.splice(i, 1);
      try { await store.del(audioKey(key, id)); await delAudio(audioStore || await realAudioStore(), id); } catch (e) { /* nothing left to delete */ }
      await store.set(key, acct);
      return json(200, Object.assign({ ok: true, signedIn: true }, publicAccount(acct)));
    }

    // The set list: the artist's own ordered pick from the songs Abe has already published. Reordering or switching songs on and
    // off needs no approval (Abe's design, 2026-12-19); only a brand-new song does.
    if (b.action === 'setlist') {
      if (!acct.published) return json(400, { error: 'Your set list opens once you are live.' });
      const ids = (Array.isArray(b.ids) ? b.ids : []).map(String);
      let after = null;
      await liveEdit(env, acct, function (g) {
        const why = pickSetList(g, ids);
        if (why) throw userErr(400, why);
        after = g.setList.slice();
      }, 'Artist update: ' + acct.name + ' changed their set list (from /artist/)');
      acct.setList = after;
      await store.set(key, acct);
      return json(200, Object.assign({ ok: true, signedIn: true }, publicAccount(acct)));
    }

    // The embed: an artist can put the BIR Open Mic on their own site. Which sites may frame it is Abe's list (collective.json),
    // so this is only a request until he approves it on the Guest artists page.
    if (b.action === 'site-request') {
      if (!acct.published || !acct.collectiveId) return json(400, { error: 'The embed opens once you are live.' });
      const v = cleanSite(b.site);
      if (v.error) return json(400, { error: v.error });
      if (!v.site) { delete acct.siteRequest; await store.set(key, acct); return json(200, Object.assign({ ok: true, signedIn: true }, publicAccount(acct))); }
      if (v.site === acct.site) return json(400, { error: 'Abe has already allowed ' + v.site + '.' });
      acct.siteRequest = { site: v.site, at: now };
      await store.set(key, acct);
      return json(200, Object.assign({ ok: true, signedIn: true }, publicAccount(acct)));
    }

    if (b.action === 'submit-review') {
      if (acct.published) return json(400, { error: 'You are already live.' });
      if (!(acct.profile && acct.profile.tipUrl)) return json(400, { error: 'Save your banner with a tip link first (step 1).' });
      if (!(acct.songs || []).length) return json(400, { error: 'Add at least one song first (step 2).' });
      acct.readyAt = now;
      await store.set(key, acct);
      return json(200, Object.assign({ ok: true, signedIn: true }, publicAccount(acct)));
    }

    return json(400, { error: 'Unknown action.' });
  } catch (e) {
    if (e.user) return json(e.status || 400, { error: e.message });
    return json(500, { error: 'Something went wrong on our side. Please try again in a minute.' });
  }
}

export default async (request) => {
  const env = { TOOLS_SESSION_SECRET: Netlify.env.get('TOOLS_SESSION_SECRET'), TOOLS_GITHUB_TOKEN: Netlify.env.get('TOOLS_GITHUB_TOKEN') };
  return handle(request, env, Date.now(), await realStore());
};

export const config = { path: '/api/artist' };
