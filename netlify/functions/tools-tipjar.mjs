// Tip jar dashboard back end (the /portal/tip-jar/ page talks to this).
//   GET  /api/tools-tipjar          -> what site.json says now (tip link set?, scene, performer, sessions)
//   POST /api/tools-tipjar          -> { action: "add", title, date, filename, data }  adds a session + its audio
//                                      { action: "remove", file }                       takes a session off the jar
//                                      { action: "look", scene, performer, heading, line, button, palette }  changes how the jar looks and reads
// Only for a signed-in tools session (the same cookie the edge gate uses). Each change is one commit on main
// made with TOOLS_GITHUB_TOKEN, a GitHub token Abe saves in Netlify (never in the repo). Netlify then deploys.
// The repo is public and publish="." serves it, so this function is the only place the token is ever used.

import { readConfig, checkToken, readCookie } from '../edge-lib/session.js';
import { newAudioId, putAudio, delAudio, putPiece, finishPieces, dropPieces, realAudioStore, AUDIO_TYPES, sessionKey, setListIds, pickSetList, setListAdd, setListDrop } from '../edge-lib/audio.js';
import { sniffAudio, MAX_SONG_BYTES, MAX_PIECES } from '../edge-lib/artists.js';

const OWNER = 'SANC-LPS';
const REPO = 'sanc-website';
const BRANCH = 'main';
const API = 'https://api.github.com/repos/' + OWNER + '/' + REPO;
const AUDIO_DIR = 'site-audio';
const AUDIO_EXT = /\.(mp3|m4a|ogg|wav)$/i;
// Netlify functions accept a request body of about 6 MB, and base64 adds a third, so keep the audio under 4 MB.
export const MAX_AUDIO_BYTES = 4000000;

export const SCENES = ['street', 'coffee', 'church'];
export const PERFORMERS = ['punk', 'emo', 'skater', 'metal'];

const HEAD = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

function json(status, body) {
  return new Response(JSON.stringify(body), { status: status, headers: HEAD });
}

function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  return origin === new URL(request.url).origin;
}

// "My Song (Take 2)" -> "my-song-take-2"
export function slug(title) {
  const s = String(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
  return s || 'session';
}

// Size of the file inside a base64 string, without decoding it.
export function base64Bytes(b64) {
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.floor(b64.length * 3 / 4) - pad;
}

export function validateAdd(input, today) {
  const title = String((input && input.title) || '').trim();
  const date = String((input && input.date) || '').trim();
  const filename = String((input && input.filename) || '').trim();
  const data = String((input && input.data) || '');
  if (!title || title.length > 100) return 'Give the session a title of 1 to 100 characters.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) return 'The date must look like 2026-12-18.';
  if (date > today) return 'The date is in the future. Use the day you recorded it.';
  const m = filename.match(AUDIO_EXT);
  if (!m) return 'The file must be an mp3, m4a, ogg or wav.';
  if (!/^[A-Za-z0-9+\/]+={0,2}$/.test(data) || data.length < 100) return 'The audio did not arrive. Pick the file again.';
  if (base64Bytes(data) > MAX_AUDIO_BYTES) return 'That file is over 4 MB, which is the most this page can send. Export it as an mp3 or m4a at a lower quality and try again.';
  return '';
}

function luminance(hex) {
  const c = [1, 3, 5].map(function (i) {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

// Same rules as lib/tipjar.js (scene, performer, palette incl. the 7:1 banner contrast). Returns { error } or { look }.
export function validateLook(input) {
  const i = input || {};
  const scene = String(i.scene || '').trim() || 'street';
  const performer = String(i.performer || '').trim() || 'punk';
  if (SCENES.indexOf(scene) < 0) return { error: 'Pick a room from the list.' };
  if (PERFORMERS.indexOf(performer) < 0) return { error: 'Pick a performer from the list.' };
  const heading = String(i.heading || '').trim();
  const line = String(i.line || '').trim();
  const button = String(i.button || '').trim();
  if (heading.length > 80) return { error: 'The heading is over 80 characters.' };
  if (line.length > 200) return { error: 'The line under the heading is over 200 characters.' };
  if (button.length > 40) return { error: 'The button text is over 40 characters.' };
  const pal = {};
  const names = { accent: 'Highlight colour', paper: 'Banner colour', tint: 'Picture tint' };
  for (const k of ['accent', 'paper', 'tint']) {
    const v = String((i.palette && i.palette[k]) || '').trim().toLowerCase();
    if (v && !/^#[0-9a-f]{6}$/.test(v)) return { error: names[k] + ' must be a colour like #e8b84b.' };
    pal[k] = v;
  }
  if (pal.paper) {
    const ratio = (luminance(pal.paper) + 0.05) / (luminance('#0d0d0b') + 0.05);
    if (ratio < 7) return { error: 'The banner colour is too dark for the black lettering (contrast ' + ratio.toFixed(1) + ' to 1, it needs 7 to 1). Pick a lighter one.' };
  }
  return { look: { scene: scene, performer: performer, heading: heading, line: line, button: button, palette: pal } };
}

export async function gh(token, method, path, body) {
  const res = await fetch(API + path, {
    method: method,
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'sanc-tools-tipjar',
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  let out = null;
  try { out = await res.json(); } catch (e) { out = null; }
  if (!res.ok) {
    const err = new Error('GitHub said ' + res.status + (out && out.message ? ': ' + out.message : ''));
    err.status = res.status;
    throw err;
  }
  return out;
}

export async function readSite(token, ref) {
  const f = await gh(token, 'GET', '/contents/site.json?ref=' + encodeURIComponent(ref));
  const text = Buffer.from(f.content, 'base64').toString('utf8');
  return JSON.parse(text);
}

export async function exists(token, ref, path) {
  try {
    await gh(token, 'GET', '/contents/' + path + '?ref=' + encodeURIComponent(ref));
    return true;
  } catch (e) {
    if (e.status === 404) return false;
    throw e;
  }
}

function summary(site) {
  const j = (site && site.tipJar) || {};
  // the library is every session; onSet says which are on the set list, and `setList` is the play order (private song keys)
  const playing = setListIds(j).map(function (id) { return 'private:' + id; });
  const sessions = (Array.isArray(j.sessions) ? j.sessions : []).map(function (s) {
    const file = sessionKey(s);
    return { title: String(s.title || ''), date: String(s.date || ''), file: file, onSet: playing.indexOf(file) >= 0 || (!s.id && !Array.isArray(j.setList)) };
  });
  return {
    tipLinkSet: !!(site && site.tip && String(site.tip.url || '').trim()),
    scene: String(j.scene || '') || 'street',
    performer: String(j.performer || '') || 'punk',
    heading: String(j.heading || ''),
    line: String(j.line || ''),
    button: String(j.button || ''),
    palette: {
      accent: String((j.palette && j.palette.accent) || ''),
      paper: String((j.palette && j.palette.paper) || ''),
      tint: String((j.palette && j.palette.tint) || '')
    },
    sessions: sessions,
    setList: playing
  };
}

// One commit on main: optional audio file plus the new site.json. Retries once if main moved meanwhile.
export async function commitChange(token, build, message) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const ref = await gh(token, 'GET', '/git/ref/heads/' + BRANCH);
    const head = ref.object.sha;
    const baseCommit = await gh(token, 'GET', '/git/commits/' + head);
    const site = await readSite(token, head);
    const plan = await build(site, head);
    const tree = [];
    if (plan.audio) {
      const blob = await gh(token, 'POST', '/git/blobs', { content: plan.audio.data, encoding: 'base64' });
      tree.push({ path: plan.audio.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    for (const x of (plan.audios || [])) { // several audio files in one commit (an artist's songs)
      const blob = await gh(token, 'POST', '/git/blobs', { content: x.data, encoding: 'base64' });
      tree.push({ path: x.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    for (const path of (plan.remove || [])) tree.push({ path: path, mode: '100644', type: 'blob', sha: null }); // delete a file
    const siteBlob = await gh(token, 'POST', '/git/blobs', { content: JSON.stringify(plan.site, null, 2) + '\n', encoding: 'utf-8' });
    tree.push({ path: 'site.json', mode: '100644', type: 'blob', sha: siteBlob.sha });
    for (const x of (plan.extra || [])) { // more text files in the same commit, e.g. collective.json
      const b = await gh(token, 'POST', '/git/blobs', { content: x.text, encoding: 'utf-8' });
      tree.push({ path: x.path, mode: '100644', type: 'blob', sha: b.sha });
    }
    const newTree = await gh(token, 'POST', '/git/trees', { base_tree: baseCommit.tree.sha, tree: tree });
    const commit = await gh(token, 'POST', '/git/commits', { message: message(plan), tree: newTree.sha, parents: [head] });
    try {
      await gh(token, 'PATCH', '/git/refs/heads/' + BRANCH, { sha: commit.sha, force: false });
      return { site: plan.site, commit: commit.sha };
    } catch (e) {
      if (e.status === 422 && attempt === 0) continue; // main moved: read it again and redo
      throw e;
    }
  }
  throw new Error('The site changed while saving. Try again.');
}

export async function handle(request, env, now, audioStore) {
  if (!sameOrigin(request)) return json(403, { error: 'Not allowed.' });
  const cfg = readConfig(function (k) { return env[k]; });
  if (!cfg) return json(503, { error: 'The tools login is not set up.' });
  const token = readCookie(request.headers.get('cookie'), 'sanc_tools');
  if (!(await checkToken(cfg.secret, token, now))) return json(401, { error: 'Signed out. Sign in again.' });

  const ghToken = String(env.TOOLS_GITHUB_TOKEN || '').trim();
  if (!ghToken) {
    return json(503, { error: 'Saving is not set up yet. Add TOOLS_GITHUB_TOKEN in the Netlify environment variables.', needsToken: true });
  }

  try {
    if (request.method === 'GET') {
      return json(200, summary(await readSite(ghToken, BRANCH)));
    }
    if (request.method !== 'POST') return json(405, { error: 'Not allowed.' });
    if (!/^application\/json/i.test(request.headers.get('content-type') || '')) return json(415, { error: 'Send JSON.' });
    let body;
    try { body = await request.json(); } catch (e) { return json(400, { error: 'That did not arrive in one piece. Try again.' }); }

    if (body.action === 'add') {
      const today = new Date(now).toISOString().slice(0, 10);
      const bad = validateAdd(body, today);
      if (bad) return json(400, { error: bad });
      const title = String(body.title).trim();
      const date = String(body.date).trim();
      const ext = String(body.filename).match(AUDIO_EXT)[0].toLowerCase().slice(1);
      // the song goes into private storage, never into the public repo; the site only records its id
      const id = newAudioId();
      const astore = audioStore || await realAudioStore();
      await putAudio(astore, id, Buffer.from(String(body.data), 'base64'), AUDIO_TYPES[ext]);
      let out;
      try {
        out = await commitChange(ghToken, async function (site) {
          const j = (site.tipJar = site.tipJar || {});
          const list = (j.sessions = Array.isArray(j.sessions) ? j.sessions : []);
          list.push({ title: title, id: id, date: date });
          setListAdd(j, id);
          return { site: site, title: title };
        }, function (plan) { return 'Tip jar: add session "' + plan.title + '" (from the tools dashboard)'; });
      } catch (e) { try { await delAudio(astore, id); } catch (e2) { /* nothing to tidy */ } throw e; }
      return json(200, Object.assign({ ok: true, commit: out.commit }, summary(out.site)));
    }

    // A long recording (a live set of an hour or more) goes up in pieces, like an artist's songs, and is assembled in private storage.
    if (body.action === 'song-chunk') {
      const upload = String(body.uploadId || '');
      const idx = Number(body.index);
      const data = String(body.data || '');
      if (!Number.isInteger(idx) || idx < 0 || idx >= MAX_PIECES) return json(400, { error: 'That upload piece was not valid. Start again.' });
      if (!/^[A-Za-z0-9+\/]+={0,2}$/.test(data) || data.length < 8) return json(400, { error: 'That upload piece did not arrive. Try again.' });
      const bad = await putPiece(audioStore || await realAudioStore(), upload, idx, Buffer.from(data, 'base64'), body.last === true);
      if (bad) return json(400, { error: bad });
      return json(200, { ok: true });
    }

    if (body.action === 'song-finish') {
      const upload = String(body.uploadId || '');
      const count = Number(body.count);
      const title = String(body.title || '').trim();
      const date = String(body.date || '').trim();
      const today = new Date(now).toISOString().slice(0, 10);
      if (!/^[a-f0-9]{16}$/.test(upload) || !Number.isInteger(count) || count < 1 || count > MAX_PIECES) return json(400, { error: 'That upload was not valid. Start again.' });
      if (!title || title.length > 100) return json(400, { error: 'Give the session a title of 1 to 100 characters.' });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) return json(400, { error: 'The date must look like 2026-12-18.' });
      if (date > today) return json(400, { error: 'The date is in the future. Use the day you recorded it.' });
      const astore = audioStore || await realAudioStore();
      const id = upload;
      const done = await finishPieces(astore, id, count, sniffAudio, MAX_SONG_BYTES, true); // Abe's own session: playable as soon as the commit lands
      if (done.error) { await dropPieces(astore, id, count); return json(400, { error: done.error }); }
      let out;
      try {
        out = await commitChange(ghToken, async function (site) {
          const j = (site.tipJar = site.tipJar || {});
          const list = (j.sessions = Array.isArray(j.sessions) ? j.sessions : []);
          list.push({ title: title, id: id, date: date });
          setListAdd(j, id);
          return { site: site, title: title };
        }, function (plan) { return 'Tip jar: add session "' + plan.title + '" (from the tools dashboard)'; });
      } catch (e) { try { await delAudio(astore, id); } catch (e2) { /* nothing to tidy */ } throw e; }
      return json(200, Object.assign({ ok: true, commit: out.commit }, summary(out.site)));
    }

    if (body.action === 'remove') {
      const file = String(body.file || '');
      let removed = '';
      const out = await commitChange(ghToken, async function (site) {
        const j = (site.tipJar = site.tipJar || {});
        const list = Array.isArray(j.sessions) ? j.sessions : [];
        const i = list.findIndex(function (s) { return sessionKey(s) === file; });
        if (i < 0) throw Object.assign(new Error('That session is already gone.'), { status: 404 });
        removed = String(list[i].title || '');
        if (list[i].id) {
          const why = setListDrop(j, String(list[i].id));
          if (why) throw Object.assign(new Error(why), { status: 400, user: true });
        }
        list.splice(i, 1);
        j.sessions = list;
        return { site: site };
      }, function () { return 'Tip jar: remove session "' + removed + '" (from the tools dashboard)'; });
      if (file.indexOf('private:') === 0) { try { await delAudio(audioStore || await realAudioStore(), file.slice(8)); } catch (e) { /* the page change is done */ } }
      return json(200, Object.assign({ ok: true, commit: out.commit }, summary(out.site)));
    }

    // The set list is Abe's ordered pick from the library. Songs already in the library can be switched on, off and reordered at will.
    if (body.action === 'setlist') {
      const ids = (Array.isArray(body.ids) ? body.ids : []).map(function (x) { return String(x).replace(/^private:/, ''); });
      const out = await commitChange(ghToken, async function (site) {
        const j = (site.tipJar = site.tipJar || {});
        const why = pickSetList(j, ids);
        if (why) throw Object.assign(new Error(why), { status: 400, user: true });
        return { site: site };
      }, function () { return 'Tip jar: change the set list (from the tools dashboard)'; });
      return json(200, Object.assign({ ok: true, commit: out.commit }, summary(out.site)));
    }

    if (body.action === 'look') {
      const v = validateLook(body);
      if (v.error) return json(400, { error: v.error });
      const out = await commitChange(ghToken, async function (site) {
        const j = (site.tipJar = site.tipJar || {});
        Object.assign(j, v.look);
        return { site: site };
      }, function () { return 'Tip jar: change the look and wording (from the tools dashboard)'; });
      return json(200, Object.assign({ ok: true, commit: out.commit }, summary(out.site)));
    }

    return json(400, { error: 'Unknown action.' });
  } catch (e) {
    if (e.user) return json(e.status || 400, { error: e.message });
    if (e.status === 401 || e.status === 403) return json(502, { error: 'GitHub refused the saved token. Check TOOLS_GITHUB_TOKEN in Netlify (it may be expired or missing permission).' });
    if (e.status === 404 && /already gone/.test(e.message)) return json(404, { error: e.message });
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

export const config = { path: '/api/tools-tipjar' };
