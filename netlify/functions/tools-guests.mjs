// Guest artists dashboard back end (the /portal/guests/ page talks to this).
//   GET  /api/tools-guests   -> the collective list and every guest artist on the tip jar
//   POST /api/tools-guests   -> { action: "member-add", name, joined, site? } / { action: "member-site", id, site } (site "" clears it)
//                               { action: "member-add", name, joined } / { action: "member-remove", id } / { action: "artist-remove", id } (member and guest spot together)
//                               { action: "guest-remove", collectiveId } / { action: "guest-hide", collectiveId, hidden }   (moderation)
//                               { action: "signup-open", open } / { action: "signup-approve", key } / { action: "signup-delete", key }   (artist sign-up requests, kept in Netlify Blobs)
//                               { action: "signup-publish", key, agreed, tipVerified: true }   (puts an approved artist's saved profile and songs on the live site; Abe has sent a small test payment to the tip link)
//                               { action: "signup-request", key, decision: approve|reject, tipVerified? } / { action: "signup-site", key, decision: approve|reject, at } / { action: "signup-song", key, id, decision: publish|reject }   (after they are live: a banner/tip link change request, and each new song, wait for Abe)
//   GET  /api/tools-guests?waiting=1  -> { count, items: [{ name, kind, text }] }: what waits for Abe (names and kinds only)
//   GET  /api/tools-guests?audio=<account key>&id=<song id>  plays a saved song so Abe can listen before publishing
//                               { action: "song-remove", collectiveId, file }   ("song-add" is refused: each artist uploads their own songs)
// Same rules as the tip jar page: signed-in tools session only, one commit on main per change with TOOLS_GITHUB_TOKEN.
// The rules a guest must meet are the ones lib/tipjar.js enforces at build time, so a change made here cannot break the build:
// a guest with no song is always saved hidden, shown again when their first song arrives, and cannot be shown with none.

import { readConfig, checkToken, readCookie } from '../edge-lib/session.js';
import { commitChange, gh, exists, validateAdd, slug, SCENES, PERFORMERS } from './tools-tipjar.mjs';
import { realStore, SETTINGS_KEY, listAccounts, waitingList, makePingToken, PING_KEY, validateLinks } from '../edge-lib/artists.js';
import { audioKey } from './artist.mjs';
import { putAudio, delAudio, setLive, readSlice, parseRange, realAudioStore, AUDIO_TYPES, sessionKey, setListAdd, setListDrop } from '../edge-lib/audio.js';

const AUDIO_DIR = 'site-audio';
const AUDIO_EXT = /\.(mp3|m4a|ogg|wav)$/i;
const HEAD = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const BRANCH = 'main';

function json(status, body) { return new Response(JSON.stringify(body), { status: status, headers: HEAD }); }
function fail(status, message) { return Object.assign(new Error(message), { status: status, user: true }); }
function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  return origin === new URL(request.url).origin;
}

async function readCollective(token, ref) {
  try {
    const f = await gh(token, 'GET', '/contents/collective.json?ref=' + encodeURIComponent(ref));
    return JSON.parse(Buffer.from(f.content, 'base64').toString('utf8'));
  } catch (e) {
    if (e.status === 404) return { members: [] };
    throw e;
  }
}
async function readSiteRaw(token, ref) {
  const f = await gh(token, 'GET', '/contents/site.json?ref=' + encodeURIComponent(ref));
  return JSON.parse(Buffer.from(f.content, 'base64').toString('utf8'));
}

export function view(site, coll) {
  const j = (site && site.tipJar) || {};
  return {
    tipLinkSet: !!(site && site.tip && String(site.tip.url || '').trim()),
    members: (coll.members || []).map(function (m) { return { id: String(m.id), name: String(m.name), joined: String(m.joined), site: String(m.site || '') }; }),
    guests: (Array.isArray(j.guests) ? j.guests : []).map(function (g) {
      return {
        collectiveId: String(g.collectiveId || ''), name: String(g.name || ''), agreed: String(g.agreed || ''),
        tipUrl: String(g.tipUrl || ''), tipLabel: String(g.tipLabel || ''), scene: String(g.scene || '') || 'street',
        performer: String(g.performer || '') || 'punk', line: String(g.line || ''), hidden: g.hidden === true,
        links: (Array.isArray(g.links) ? g.links : []).map(function (l) { return { label: String((l && l.label) || ''), url: String((l && l.url) || '') }; }),
        setList: Array.isArray(g.setList) ? g.setList.map(String) : null,
        sessions: (Array.isArray(g.sessions) ? g.sessions : []).map(function (s) {
          return { title: String(s.title || ''), date: String(s.date || ''), file: sessionKey(s) };
        })
      };
    })
  };
}

function isDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)); }

// A member's own website: a plain host name (example.com). Same rule as lib/collective.js. Empty is allowed.
// People paste whole addresses, so a leading https:// , www. is not stripped silently except the scheme and a trailing slash.
export function cleanSite(raw) {
  let v = String(raw || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (!v) return { site: '' };
  if (!/^(?=.{4,100}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(v)) return { error: 'The website must be a plain address like example.com (no path, no extra parts).' };
  return { site: v };
}

export function validateMember(input, today) {
  const name = String((input && input.name) || '').trim();
  const joined = String((input && input.joined) || '').trim();
  if (!name || name.length > 40) return { error: 'Give the artist a name of 1 to 40 characters.' };
  if (!isDate(joined)) return { error: 'The sign-up date must look like 2026-12-19.' };
  if (joined > today) return { error: 'The sign-up date is in the future.' };
  const st = cleanSite(input && input.site);
  if (st.error) return { error: st.error };
  return { name: name, joined: joined, site: st.site };
}

export function validateGuest(input, today) {
  const i = input || {};
  const name = String(i.name || '').trim();
  const agreed = String(i.agreed || '').trim();
  const tipUrl = String(i.tipUrl || '').trim();
  const tipLabel = String(i.tipLabel || '').trim();
  const scene = String(i.scene || '').trim() || 'street';
  const performer = String(i.performer || '').trim() || 'punk';
  const line = String(i.line || '').trim();
  if (!name || name.length > 40) return { error: 'Give the guest a banner name of 1 to 40 characters.' };
  if (!isDate(agreed)) return { error: 'Enter the date the artist agreed, like 2026-12-19.' };
  if (agreed > today) return { error: 'The agreed date is in the future.' };
  if (!/^https:\/\/[^\s"'<>]+$/.test(tipUrl)) return { error: 'The tip link must start with https://' };
  if (tipLabel.length > 40) return { error: 'The tip button text is over 40 characters.' };
  if (line.length > 200) return { error: 'The line is over 200 characters.' };
  if (SCENES.indexOf(scene) < 0) return { error: 'Pick a room from the list.' };
  if (PERFORMERS.indexOf(performer) < 0) return { error: 'Pick a performer from the list.' };
  return { guest: { name: name, agreed: agreed, tipUrl: tipUrl, tipLabel: tipLabel, scene: scene, performer: performer, line: line, hidden: i.hidden === true } };
}

function memberId(name, taken) {
  const base = String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'artist';
  let id = base, n = 2;
  while (taken.indexOf(id) >= 0) { id = base + '-' + n; n++; }
  return id;
}

function collText(coll) { return JSON.stringify(coll, null, 2) + '\n'; }

// one commit; build(site, coll, head) mutates and returns { audio?, note }
async function change(token, build, message) {
  let coll = null;
  const out = await commitChange(token, async function (site, head) {
    coll = await readCollective(token, head);
    coll.members = Array.isArray(coll.members) ? coll.members : [];
    const plan = await build(site, coll, head);
    plan.site = site;
    plan.extra = [{ path: 'collective.json', text: collText(coll) }];
    return plan;
  }, message);
  return view(out.site, coll);
}

function findGuest(site, id) {
  const j = (site.tipJar = site.tipJar || {});
  const list = (j.guests = Array.isArray(j.guests) ? j.guests : []);
  return { list: list, i: list.findIndex(function (g) { return String(g.collectiveId) === id; }) };
}

// The sign-up account (if any) that owns this collective member's page. Artists who signed up edit their own page.
async function accountFor(st, id) {
  if (!st || !id) return null;
  const all = await listAccounts(st);
  return all.find(function (x) { return x.collectiveId === id && x.published; }) || null;
}

// A song uploaded now is already in the private audio store (not live). One saved whole by an older version is moved there.
async function haveAudio(st, astore, acctKey, sg) {
  if (await astore.get('a/' + sg.id + '/m')) return true;
  const raw = await st.getRaw(audioKey(acctKey, sg.id));
  if (!raw) return false;
  await putAudio(astore, sg.id, raw, AUDIO_TYPES[sg.ext] || 'application/octet-stream', false);
  return true;
}

export async function handle(request, env, now, storeIn, audioStoreIn) {
  if (!sameOrigin(request)) return json(403, { error: 'Not allowed.' });
  const cfg = readConfig(function (k) { return env[k]; });
  if (!cfg) return json(503, { error: 'The tools login is not set up.' });
  const token = readCookie(request.headers.get('cookie'), 'sanc_tools');
  if (!(await checkToken(cfg.secret, token, now))) return json(401, { error: 'Signed out. Sign in again.' });
  const ghToken = String(env.TOOLS_GITHUB_TOKEN || '').trim();
  const onlyWaiting = request.method === 'GET' && new URL(request.url).searchParams.get('waiting') === '1';
  if (!ghToken && !onlyWaiting) return json(503, { error: 'Saving is not set up yet. Add TOOLS_GITHUB_TOKEN in the Netlify environment variables.', needsToken: true });

  let audioCache = audioStoreIn || null;
  const audioStore = async function () { if (!audioCache) audioCache = await realAudioStore(); return audioCache; };
  let storeCache = storeIn || null;
  const getStore = async function () { if (!storeCache) storeCache = await realStore(); return storeCache; };
  // the sign-up requests ride along with every answer; if the private store is unavailable the rest still works
  const withSignups = async function (v) {
    try {
      const st = await getStore();
      const set = await st.get(SETTINGS_KEY);
      const su = await listAccounts(st);
      return Object.assign(v, { signupOpen: !!(set && set.signupOpen === true), signups: su, waiting: waitingList(su), pingSince: String(((await st.get(PING_KEY)) || {}).createdAt || ''), signupsError: '' });
    } catch (e) {
      return Object.assign(v, { signupOpen: false, signups: [], waiting: [], signupsError: 'Sign-up requests are not available (' + String(e.message || e).slice(0, 80) + ').' });
    }
  };
  const reply = async function (extra, v) { return json(200, await withSignups(Object.assign(extra, v))); };

  try {
    if (onlyWaiting) { // the count for the admin menu and the Waiting for you block: names and kinds only
      const w = waitingList(await listAccounts(await getStore()));
      return json(200, { count: w.length, items: w });
    }
    if (request.method === 'GET' && new URL(request.url).searchParams.get('audio')) {
      const q = new URL(request.url).searchParams;
      const ak = q.get('audio'), sid = String(q.get('id') || '');
      const st = await getStore();
      const ac = /^account\/[0-9a-f]{64}$/.test(ak) ? await st.get(ak) : null;
      const song = ac && (ac.songs || []).find(function (x) { return x.id === sid; });
      if (!song) return json(404, { error: 'That song is not there.' });
      const types = { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', wav: 'audio/wav' };
      const astore0 = await audioStore();
      const man = await astore0.get('a/' + sid + '/m');
      if (!man) { // an older song, saved whole before long sets were possible
        const buf = await st.getRaw(audioKey(ak, sid));
        if (!buf) return json(404, { error: 'That song is not there.' });
        return new Response(buf, { status: 200, headers: { 'Content-Type': types[song.ext] || 'application/octet-stream', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
      }
      // Abe listens before publishing: the same slices as the public player (a long song cannot go out in one reply), after the tools login
      const rg = parseRange(request.headers.get('range'), man.size);
      if (!rg) return new Response('Bad range.', { status: 416, headers: { 'Content-Range': 'bytes */' + man.size } });
      const r = await readSlice(astore0, sid, rg.start, rg.end);
      if (!r) return json(404, { error: 'That song is not there.' });
      if (r.unsatisfiable) return new Response('Bad range.', { status: 416, headers: { 'Content-Range': 'bytes */' + r.size } });
      return new Response(new Uint8Array(r.body), { status: 206, headers: { 'Content-Type': r.type, 'Content-Length': String(r.body.length), 'Content-Range': 'bytes ' + r.start + '-' + r.end + '/' + r.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
    }
    if (request.method === 'GET') {
      return json(200, await withSignups(view(await readSiteRaw(ghToken, BRANCH), await readCollective(ghToken, BRANCH))));
    }
    if (request.method !== 'POST') return json(405, { error: 'Not allowed.' });
    if (!/^application\/json/i.test(request.headers.get('content-type') || '')) return json(415, { error: 'Send JSON.' });
    let body;
    try { body = await request.json(); } catch (e) { return json(400, { error: 'That did not arrive in one piece. Try again.' }); }
    const today = new Date(now).toISOString().slice(0, 10);
    const id = String(body.collectiveId || body.id || '').trim();

    if (body.action === 'member-add') {
      const v = validateMember(body, today);
      if (v.error) return json(400, { error: v.error });
      const res = await change(ghToken, async function (site, coll) {
        if (coll.members.some(function (m) { return String(m.name).toLowerCase() === v.name.toLowerCase(); })) throw fail(400, v.name + ' is already in the collective.');
        const nm = { id: memberId(v.name, coll.members.map(function (m) { return m.id; })), name: v.name, joined: v.joined };
        if (v.site) nm.site = v.site;
        coll.members.push(nm);
        return {};
      }, function () { return 'Collective: add ' + v.name + ' (from the tools dashboard)'; });
      return reply({ ok: true }, res);
    }

    if (body.action === 'member-site') {
      const st = cleanSite(body.site);
      if (st.error) return json(400, { error: st.error });
      let who = '';
      const res = await change(ghToken, async function (site, coll) {
        const m = coll.members.find(function (x) { return String(x.id) === id; });
        if (!m) throw fail(404, 'That artist is not on the collective list.');
        who = String(m.name);
        if (st.site) m.site = st.site; else delete m.site;
        return {};
      }, function () { return 'Collective: ' + (st.site ? 'set website of ' + who + ' to ' + st.site : 'clear website of ' + who) + ' (from the tools dashboard)'; });
      return reply({ ok: true }, res);
    }

    if (body.action === 'ping-token') { // the token for the daily ping: shown once, only its hash is kept; making a new one cancels the old
      const token = await makePingToken(await getStore(), now);
      return json(200, { token: token });
    }

    if (body.action === 'member-remove') {
      let who = '';
      const res = await change(ghToken, async function (site, coll) {
        const k = coll.members.findIndex(function (m) { return String(m.id) === id; });
        if (k < 0) throw fail(404, 'That artist is already off the list.');
        if (findGuest(site, id).i >= 0) throw fail(400, 'Remove them as a guest artist first, then take them off the collective.');
        who = String(coll.members[k].name);
        coll.members.splice(k, 1);
        return {};
      }, function () { return 'Collective: remove ' + who + ' (from the tools dashboard)'; });
      return reply({ ok: true }, res);
    }

    if (body.action === 'artist-remove') { // one step for the one-card page: the guest entry (if any) and the member, in one commit
      let who = '';
      const res = await change(ghToken, async function (site, coll) {
        const k = coll.members.findIndex(function (m) { return String(m.id) === id; });
        if (k < 0) throw fail(404, 'That artist is already off the list.');
        who = String(coll.members[k].name);
        const f = findGuest(site, id);
        if (f.i >= 0) f.list.splice(f.i, 1);
        coll.members.splice(k, 1);
        return {};
      }, function () { return 'Collective: remove ' + who + ' and any guest spot (from the tools dashboard)'; });
      return reply({ ok: true }, res);
    }

    if (body.action === 'guest-save') {
      // Guests appear only when an artist signs up and Abe publishes their first set.
      return json(400, { error: 'Guests are added when you publish an artist\'s first set. You can hide or remove them here.' });
    }

    if (body.action === 'guest-remove') {
      let who = '';
      const res = await change(ghToken, async function (site) {
        const f = findGuest(site, id);
        if (f.i < 0) throw fail(404, 'That guest is already gone.');
        who = String(f.list[f.i].name || '');
        f.list.splice(f.i, 1);
        return {};
      }, function () { return 'Guest artists: remove ' + who + ' (from the tools dashboard)'; });
      return reply({ ok: true }, res);
    }

    if (body.action === 'guest-hide') {
      const hide = body.hidden === true;
      let who = '';
      const res = await change(ghToken, async function (site) {
        const f = findGuest(site, id);
        if (f.i < 0) throw fail(404, 'That guest is already gone.');
        const g = f.list[f.i];
        if (!hide && !(Array.isArray(g.sessions) && g.sessions.length)) throw fail(400, 'They have no song to show yet.');
        who = String(g.name || '');
        g.hidden = hide;
        return {};
      }, function () { return 'Moderation: ' + (hide ? 'hide ' : 'show ') + who + ' (from the tools dashboard)'; });
      return reply({ ok: true }, res);
    }

    if (body.action === 'song-add') {
      // Abe decided (2026-12-19): each artist uploads their own music. Nobody uploads a song for someone else.
      return json(400, { error: 'Artists upload their own songs at /artist/. You can hide or remove a song, never add one for them.' });
    }

    if (body.action === 'song-remove') {
      const file = String(body.file || '');
      const res = await change(ghToken, async function (site) {
        const f = findGuest(site, id);
        if (f.i < 0) throw fail(404, 'That guest is already gone.');
        const g = f.list[f.i];
        const list = Array.isArray(g.sessions) ? g.sessions : [];
        const k = list.findIndex(function (s) { return sessionKey(s) === file; });
        if (k < 0) throw fail(404, 'That song is already gone.');
        const why = list[k].id ? setListDrop(g, String(list[k].id)) : '';
        if (why) throw fail(400, why);
        list.splice(k, 1);
        g.sessions = list;
        if (!list.length) g.hidden = true; // no song left: hide, or the build would stop
        return file.indexOf('private:') === 0 ? {} : { remove: [file.replace(/^\//, '')] };
      }, function () { return 'Moderation: remove a song for ' + id + ' (from the tools dashboard)'; });
      if (file.indexOf('private:') === 0) { try { await delAudio(await audioStore(), file.slice(8)); } catch (e) { /* the page change is done */ } }
      try { // keep the artist's own list in step
        const st = await getStore(), ac = await accountFor(st, id);
        if (ac) { const acct = await st.get(ac.key); acct.songs = (acct.songs || []).filter(function (x) { return String(x.file) !== file; }); if (Array.isArray(acct.setList)) acct.setList = acct.setList.filter(function (x) { return 'private:' + x !== file; }); await st.set(ac.key, acct); }
      } catch (e) { /* the page change is done; the artist's list is tidied next time */ }
      return reply({ ok: true }, res);
    }

    if (body.action === 'signup-open') {
      const st = await getStore();
      const cur = (await st.get(SETTINGS_KEY)) || {};
      cur.signupOpen = body.open === true;
      await st.set(SETTINGS_KEY, cur);
      return reply({ ok: true }, view(await readSiteRaw(ghToken, BRANCH), await readCollective(ghToken, BRANCH)));
    }

    if (body.action === 'signup-delete') {
      const st = await getStore();
      const key = String(body.key || '');
      if (key.indexOf('account/') !== 0 || !(await st.get(key))) return json(404, { error: 'That sign-up is already gone.' });
      await st.del(key);
      return reply({ ok: true }, view(await readSiteRaw(ghToken, BRANCH), await readCollective(ghToken, BRANCH)));
    }

    if (body.action === 'signup-approve') {
      const st = await getStore();
      const key = String(body.key || '');
      const acct = key.indexOf('account/') === 0 ? await st.get(key) : null;
      if (!acct) return json(404, { error: 'That sign-up is already gone.' });
      if (acct.status === 'approved') return json(400, { error: 'Already approved.' });
      const joined = String(acct.createdAt || '').slice(0, 10) || today;
      let newId = '';
      const res = await change(ghToken, async function (site, coll) {
        if (coll.members.some(function (m) { return String(m.name).toLowerCase() === String(acct.name).toLowerCase(); })) throw fail(400, acct.name + ' is already in the collective. Delete this sign-up or ask the artist for a different name.');
        newId = memberId(acct.name, coll.members.map(function (m) { return m.id; }));
        coll.members.push({ id: newId, name: acct.name, joined: joined });
        return {};
      }, function () { return 'Collective: add ' + acct.name + ' (approved sign-up, from the tools dashboard)'; });
      acct.status = 'approved';
      acct.collectiveId = newId;
      acct.approvedAt = new Date(now).toISOString();
      await st.set(key, acct);
      return reply({ ok: true }, res);
    }

    if (body.action === 'signup-publish') {
      const st = await getStore();
      const key = String(body.key || '');
      const acct = key.indexOf('account/') === 0 ? await st.get(key) : null;
      const agreed = String(body.agreed || '').trim();
      if (!acct) return json(404, { error: 'That sign-up is already gone.' });
      if (acct.status !== 'approved') return json(400, { error: 'Approve the sign-up first.' });
      if (acct.published) return json(400, { error: 'Already published.' });
      if (!isDate(agreed)) return json(400, { error: 'Enter the date the artist agreed to the terms, like 2026-12-19.' });
      if (agreed > today) return json(400, { error: 'The agreed date is in the future.' });
      if (body.tipVerified !== true) return json(400, { error: 'Send the artist a small amount through their tip link and confirm with them privately that it is theirs. Then publish and tick that you did.' });
      if (String(body.tipUrl || '') !== String((acct.profile && acct.profile.tipUrl) || '')) return json(409, { error: 'Their tip link changed since you looked. Reload the page and check the new link before publishing.' });
      const pr = acct.profile;
      if (!pr || !pr.tipUrl) return json(400, { error: 'They have not saved a profile with a tip link yet.' });
      const songs = acct.songs || [];
      if (!songs.length) return json(400, { error: 'They have not uploaded a song yet.' });
      const v = validateGuest({ name: pr.name, agreed: agreed, tipUrl: pr.tipUrl, tipLabel: pr.tipLabel, scene: pr.scene, performer: pr.performer, line: pr.line, hidden: false }, today);
      if (v.error) return json(400, { error: v.error });
      const lkp = validateLinks(pr.links);
      if (lkp.error) return json(400, { error: lkp.error });
      const audios = [];
      const astore = await audioStore();
      for (const sg of songs) {
        if (!(await haveAudio(st, astore, key, sg))) return json(400, { error: 'The audio for "' + sg.title + '" is missing. Ask the artist to upload it again.' });
        audios.push({ song: sg });
      }
      // the songs are already in private storage; publishing makes them playable, and the commit records only their ids
      const flipped = []; // only audio this request made playable is hidden again on failure: an id that was already live stays live
      for (const a of audios) {
        const m = await astore.get('a/' + a.song.id + '/m');
        if (m && m.live === false) { await setLive(astore, a.song.id, true); flipped.push(a.song.id); }
      }
      let res;
      try {
        res = await change(ghToken, async function (site, coll) {
          if (!coll.members.some(function (m) { return String(m.id) === acct.collectiveId; })) throw fail(400, 'They are not on the collective list.');
          const f = findGuest(site, acct.collectiveId);
          const sessions = audios.map(function (a) { a.song.file = 'private:' + a.song.id; return { title: a.song.title, id: a.song.id, date: a.song.date }; });
          if (f.i >= 0) { // already on the site: fine if this is a retry of the same publish, otherwise refuse
            const have = Array.isArray(f.list[f.i].sessions) ? f.list[f.i].sessions : [];
            if (sessions.every(function (x) { return have.some(function (h) { return h.id === x.id; }); })) return {};
            throw fail(400, 'They are already a guest artist.');
          }
          f.list.push({ name: v.guest.name, collectiveId: acct.collectiveId, agreed: v.guest.agreed, tipUrl: v.guest.tipUrl, tipLabel: v.guest.tipLabel,
            scene: v.guest.scene, performer: v.guest.performer, line: v.guest.line, sessions: sessions, hidden: false });
          if (lkp.links.length) f.list[f.list.length - 1].links = lkp.links;
          return {};
        }, function () { return 'Guest artists: publish ' + pr.name + ' (from the tools dashboard)'; });
      } catch (e) { for (const fid of flipped) { try { await setLive(astore, fid, false); } catch (e2) { /* nothing to tidy */ } } throw e; }
      const fr3 = (await st.get(key)) || acct; // songs may have been added while the commit ran
      const filed = {}; audios.forEach(function (x) { filed[x.song.id] = x.song.file; });
      fr3.songs = (fr3.songs || []).map(function (x) { return filed[x.id] ? Object.assign({}, x, { file: filed[x.id] }) : Object.assign({}, x, { pending: true }); }); // a late upload waits for review
      fr3.tipVerified = true;
      fr3.published = true;
      fr3.publishedAt = new Date(now).toISOString();
      fr3.agreed = agreed;
      await st.set(key, fr3);
      for (const x of audios) { try { await st.del(audioKey(key, x.song.id)); } catch (e) { /* kept copy is harmless */ } } // only after the account says published, so a retry can still find the audio
      return reply({ ok: true }, res);
    }

    // After an artist is live: Abe decides on a change request (banner name, line, button text, tip link) ...
    if (body.action === 'signup-request') {
      const st = await getStore();
      const key = String(body.key || '');
      const acct = key.indexOf('account/') === 0 ? await st.get(key) : null;
      if (!acct || !acct.published) return json(404, { error: 'That artist is not live.' });
      const rq = acct.request;
      if (!rq) return json(404, { error: 'There is no change waiting.' });
      if (body.decision === 'reject') {
        if (Number(body.at) !== Number(rq.at)) return json(409, { error: 'They changed their request since you looked. Reload the page and check it again.' });
        delete acct.request;
        await st.set(key, acct);
        return reply({ ok: true }, view(await readSiteRaw(ghToken, BRANCH), await readCollective(ghToken, BRANCH)));
      }
      if (body.decision !== 'approve') return json(400, { error: 'Approve or reject.' });
      const cur = acct.profile || {};
      const tipChanged = String(rq.tipUrl || '') !== String(cur.tipUrl || '');
      if (Number(body.at) !== Number(rq.at) || String(body.tipUrl || '') !== String(rq.tipUrl || '')) return json(409, { error: 'They changed their request since you looked. Reload the page and check it again.' });
      if (tipChanged && body.tipVerified !== true) return json(400, { error: 'The tip link changed. Send them a small amount through the new link and confirm privately that it is theirs, then approve and tick that you did.' });
      const v = validateGuest({ name: rq.name, agreed: acct.agreed || today, tipUrl: rq.tipUrl, tipLabel: rq.tipLabel, scene: cur.scene || 'street', performer: cur.performer || 'punk', line: rq.line, hidden: false }, today);
      if (v.error) return json(400, { error: v.error });
      const lkr = Array.isArray(rq.links) ? validateLinks(rq.links) : { links: null }; // an older request has no links: leave the live ones alone
      if (lkr.error) return json(400, { error: lkr.error });
      const res = await change(ghToken, async function (site) {
        const f = findGuest(site, acct.collectiveId);
        if (f.i < 0) throw fail(404, 'They are not a guest artist any more.');
        Object.assign(f.list[f.i], { name: v.guest.name, tipUrl: v.guest.tipUrl, tipLabel: v.guest.tipLabel, line: v.guest.line });
        if (lkr.links) { if (lkr.links.length) f.list[f.i].links = lkr.links; else delete f.list[f.i].links; }
        return {};
      }, function () { return 'Guest artists: approve a change for ' + rq.name + ' (from the tools dashboard)'; });
      const fresh = (await st.get(key)) || acct; // the artist may have saved while the commit ran
      fresh.profile = Object.assign({}, fresh.profile || cur, { name: rq.name, tipUrl: rq.tipUrl, tipLabel: rq.tipLabel, line: rq.line }, lkr.links ? { links: lkr.links } : {});
      if (tipChanged) fresh.tipVerified = true;
      if (fresh.request && Number(fresh.request.at) === Number(rq.at)) delete fresh.request; // a newer request stays
      await st.set(key, fresh);
      return reply({ ok: true }, res);
    }

    // An artist asks for the embed to be allowed on their own site (acct.siteRequest); approving sets members[].site, which is
    // what lets that site frame /embed/ (netlify/edge-functions/embed-frame.js).
    if (body.action === 'signup-site') {
      const st = await getStore();
      const key = String(body.key || '');
      const acct = key.indexOf('account/') === 0 ? await st.get(key) : null;
      if (!acct || !acct.published) return json(404, { error: 'That artist is not live.' });
      const rq = acct.siteRequest;
      if (!rq) return json(404, { error: 'There is no website request waiting.' });
      if (Number(body.at) !== Number(rq.at)) return json(409, { error: 'They changed their request since you looked. Reload the page and check it again.' });
      if (body.decision === 'reject') {
        delete acct.siteRequest;
        await st.set(key, acct);
        return reply({ ok: true }, view(await readSiteRaw(ghToken, BRANCH), await readCollective(ghToken, BRANCH)));
      }
      if (body.decision !== 'approve') return json(400, { error: 'Approve or reject.' });
      const v = cleanSite(rq.site);
      if (v.error || !v.site) return json(400, { error: v.error || 'That address is empty.' });
      const res = await change(ghToken, async function (site, coll) {
        const m = coll.members.find(function (x) { return String(x.id) === acct.collectiveId; });
        if (!m) throw fail(404, 'That artist is not on the collective list.');
        m.site = v.site;
        return {};
      }, function () { return 'Collective: allow the embed on ' + v.site + ' for ' + acct.name + ' (from the tools dashboard)'; });
      const fresh = (await st.get(key)) || acct;
      fresh.site = v.site;
      if (fresh.siteRequest && Number(fresh.siteRequest.at) === Number(rq.at)) delete fresh.siteRequest;
      await st.set(key, fresh);
      return reply({ ok: true }, res);
    }

    // ... and on each new song they add (private until he listens and publishes it)
    if (body.action === 'signup-song') {
      const st = await getStore();
      const key = String(body.key || '');
      const acct = key.indexOf('account/') === 0 ? await st.get(key) : null;
      if (!acct || !acct.published) return json(404, { error: 'That artist is not live.' });
      const sid = String(body.id || '');
      const sg = (acct.songs || []).find(function (x) { return x.id === sid && x.pending === true; });
      if (!sg) return json(404, { error: 'That song is not waiting any more.' });
      if (body.decision === 'reject') {
        const fr = (await st.get(key)) || acct;
        fr.songs = (fr.songs || []).filter(function (x) { return x.id !== sid; });
        try { await st.del(audioKey(key, sid)); await delAudio(await audioStore(), sid); } catch (e) { /* nothing left to delete */ }
        await st.set(key, fr);
        return reply({ ok: true }, view(await readSiteRaw(ghToken, BRANCH), await readCollective(ghToken, BRANCH)));
      }
      if (body.decision !== 'publish') return json(400, { error: 'Publish or reject.' });
      const astore = await audioStore();
      if (!(await haveAudio(st, astore, key, sg))) return json(400, { error: 'The audio for "' + sg.title + '" is missing. Ask the artist to upload it again.' });
      const file = 'private:' + sid;
      const m0 = await astore.get('a/' + sid + '/m');
      const madeNow = !!(m0 && m0.live === false); // only hide it again on failure if this request made it playable
      if (madeNow) await setLive(astore, sid, true);
      let res;
      try {
        res = await change(ghToken, async function (site) {
          const f = findGuest(site, acct.collectiveId);
          if (f.i < 0) throw fail(404, 'They are not a guest artist any more.');
          const g = f.list[f.i];
          g.sessions = Array.isArray(g.sessions) ? g.sessions : [];
          if (!g.sessions.some(function (x) { return x.id === sid; })) { g.sessions.push({ title: sg.title, id: sid, date: sg.date }); setListAdd(g, sid); } // a retry after a lost reply must not add it twice
          if (g.hidden === true && body.show === true) g.hidden = false;
          return {};
        }, function () { return 'Guest artists: publish a new song for ' + acct.name + ' (from the tools dashboard)'; });
      } catch (e) { if (madeNow) { try { await setLive(astore, sid, false); } catch (e2) { /* nothing to tidy */ } } throw e; }
      const fr2 = (await st.get(key)) || acct; // new uploads may have arrived during the commit
      const mine = (fr2.songs || []).find(function (x) { return x.id === sid; });
      if (mine) { mine.file = file; delete mine.pending; }
      if (Array.isArray(fr2.setList) && fr2.setList.indexOf(sid) < 0) fr2.setList.push(sid);
      await st.set(key, fr2);
      try { await st.del(audioKey(key, sid)); } catch (e) { /* kept copy is harmless */ }
      return reply({ ok: true }, res);
    }

    return json(400, { error: 'Unknown action.' });
  } catch (e) {
    if (e.user) return json(e.status || 400, { error: e.message });
    if (e.status === 401 || e.status === 403) return json(502, { error: 'GitHub refused the saved token. Check TOOLS_GITHUB_TOKEN in Netlify (it may be expired or missing permission).' });
    return json(502, { error: String(e.message || 'Could not save.') });
  }
}

export default async (request) => {
  const env = {
    TOOLS_PASSWORD: Netlify.env.get('TOOLS_PASSWORD'),
    TOOLS_SESSION_SECRET: Netlify.env.get('TOOLS_SESSION_SECRET'),
    TOOLS_GITHUB_TOKEN: Netlify.env.get('TOOLS_GITHUB_TOKEN')
  };
  return handle(request, env, Date.now());
};

export const config = { path: '/api/tools-guests' };
