// The busker's guitar-case tip jar on the home page.
//
// site.json owns the record:
//   tipJar: { heading, line, button, scene, performer, palette: { accent, paper, tint }, sessions: [ { title, id | file, date } ], setList: [ id, ... ],
//             guests: [ { name, collectiveId, agreed, tipUrl, tipLabel, scene, performer, logo, palette, links, line, hidden, sessions, setList } ] }
// scene is street (default), coffee or church; performer is punk (default), emo, skater or metal
// and plays in every room.
// plus the existing tip: { url, label }. The jar renders only when tip.url is
// set (it is a front for that link) AND there is at least one session. Either
// missing means nothing renders: no empty case, no dead player. A session that
// is set but broken (no title, bad date, audio file not on disk) stops the build,
// because a broken player is worse than a loud failure Abe can fix in one edit.
//
// A session's audio is either `id` (a protected song kept in private Netlify Blobs, played through /api/audio-token)
// or `file` (an older public file in site-audio/, named by just the name).

const fs = require('fs');
const path = require('path');
const { tipLink } = require('./tip.js');
const { SCENE_IDS, PERFORMERS } = require('./tipjar-scenes.js');
const collective = require('./collective.js');

const DEFAULT_HEADING = { street: 'Fresh from the street corner', coffee: 'Fresh from the coffee shop', church: 'Fresh from the church' };
const DEFAULT_LINE = 'Tap the scene to listen.';
// the street corner has a guitar case to tap; the indoor rooms are tapped as a picture
const DEFAULT_BUTTON = 'Throw an Artist a Tip';
const AUDIO_DIR = 'site-audio';
const AUDIO_EXT = /\.(mp3|m4a|ogg|wav)$/i;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function prettyDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return MONTHS[parseInt(m[2], 10) - 1] + ' ' + parseInt(m[3], 10) + ', ' + m[1];
}

// palette: optional hex colours { accent, paper, tint }. Empty = the default. They go straight into the drawing,
// so only #rrggbb is accepted, and the banner colour must keep the black lettering readable (contrast 7:1).
function luminance(hex) {
  const c = [1, 3, 5].map(function (i) {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function palette(p) {
  const out = {};
  ['accent', 'paper', 'tint'].forEach(function (k) {
    const v = String((p && p[k]) || '').trim();
    if (!v) return;
    if (!/^#[0-9a-fA-F]{6}$/.test(v)) throw new Error('site.json tipJar.palette.' + k + ' must be a colour like #e8b84b, got: ' + v);
    out[k] = v.toLowerCase();
  });
  if (out.paper) {
    const ratio = (luminance(out.paper) + 0.05) / (luminance('#0d0d0b') + 0.05);
    if (ratio < 7) throw new Error('site.json tipJar.palette.paper is too dark for the black banner lettering (contrast ' + ratio.toFixed(1) + ':1, needs 7:1): ' + out.paper);
  }
  return out;
}

// sessions: [ { title, file, date } ] -> [ { title, src, date, pretty } ], newest first (same-day keeps written order).
function parseSessions(raw, label, root) {
  const sessions = raw.map(function (s, i) {
    const where = label + '[' + i + ']';
    const title = String((s && s.title) || '').trim();
    // the CMS stores an uploaded file as '/site-audio/name.mp3'; accept that as well as 'name.mp3'
    const id = String((s && s.id) || '').trim();
    const file = String((s && s.file) || '').trim().replace(new RegExp('^/' + AUDIO_DIR + '/'), '');
    const date = String((s && s.date) || '').trim();
    if (!title) throw new Error(where + ' needs a title');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) {
      throw new Error(where + ' date must be YYYY-MM-DD, got: ' + date);
    }
    if (id) {
      // a protected song: the audio is in private storage (Netlify Blobs), so there is no file to find on disk
      if (file) throw new Error(where + ' has both an id and a file; use one');
      if (!/^[a-f0-9]{16}$/.test(id)) throw new Error(where + ' id must be 16 lowercase hex characters, got: ' + id);
      return { title: title, src: 'private:' + id, date: date, pretty: prettyDate(date) };
    }
    if (!AUDIO_EXT.test(file) || /[\/\\]/.test(file)) {
      throw new Error(where + ' needs an id (protected song) or a plain .mp3/.m4a/.ogg/.wav file name in ' + AUDIO_DIR + '/, got: ' + file);
    }
    if (!fs.existsSync(path.join(root, AUDIO_DIR, file))) {
      throw new Error(where + ' audio file not found: ' + AUDIO_DIR + '/' + file);
    }
    return { title: title, src: '/' + AUDIO_DIR + '/' + file, date: date, pretty: prettyDate(date) };
  });
  sessions.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  return sessions;
}

// The library is every session in site.json; the set list is an optional ordered pick from it: `setList: [id, ...]`
// (ROADMAP item 25). With no setList, every session plays, newest first. With one, only those songs play, in that order.
// An id that is not in the library stops the build, like any other broken record. `sessions.newest` is the newest
// recording date on the set list (what "Set list last updated" shows).
function applySetList(sessions, setList, label) {
  let shown = sessions;
  if (setList !== undefined && setList !== null) {
    if (!Array.isArray(setList) || !setList.length) throw new Error(label + '.setList must be a list with at least one song id (or leave it out to play every session)');
    const seen = {};
    shown = setList.map(function (id) {
      const key = 'private:' + String(id);
      const hit = sessions.find(function (s) { return s.src === key; });
      if (!hit) throw new Error(label + '.setList names "' + id + '", which is not one of the sessions');
      if (seen[key]) throw new Error(label + '.setList names "' + id + '" twice');
      seen[key] = true;
      return hit;
    });
  }
  const newest = shown.reduce(function (n, s) { return !n || s.date > n.date ? s : n; }, null);
  shown.newest = { date: newest.date, pretty: newest.pretty };
  return shown;
}

// links: up to three extra links a guest shows while they are on stage, { label (1 to 30 characters), url (https) }.
// Same rules as validateLinks in netlify/edge-lib/artists.js; an entry that breaks them stops the build.
function parseLinks(raw, where) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new Error(where + '.links must be a list');
  if (raw.length > 3) throw new Error(where + '.links has more than 3 links');
  return raw.map(function (l, n) {
    const label = String((l && l.label) || '').trim();
    const url = String((l && l.url) || '').trim();
    if (!label || label.length > 30) throw new Error(where + '.links[' + n + '] needs a label of 1 to 30 characters');
    if (url.length > 300 || !/^https:\/\/[^\s"'<>]+$/.test(url)) throw new Error(where + '.links[' + n + '] url must be an https address, got: ' + url);
    return { label: label, url: url };
  });
}

// guests: other artists who play on this site (ROADMAP item 21). Each needs a name, an https tip link, at least one
// session, `collectiveId` (a member of the collective, see lib/collective.js) and `agreed`, the date the artist agreed (for a sign-up, the date they accepted the terms). `hidden: true` skips an entry without checking it.
function parseGuests(list, root) {
  const out = [];
  const roster = collective.members(root);
  (Array.isArray(list) ? list : []).forEach(function (g, i) {
    if (g && g.hidden === true) return;
    const where = 'site.json tipJar.guests[' + i + ']';
    const name = String((g && g.name) || '').trim();
    if (!name || name.length > 40) throw new Error(where + ' needs a name of 1 to 40 characters');
    const cid = String((g && g.collectiveId) || '').trim();
    if (!roster.some(function (m) { return m.id === cid; })) {
      throw new Error(where + ' (' + name + ') must be a member of the collective: collectiveId "' + cid + '" is not in collective.json. Add them there once they have signed up, or set hidden: true.');
    }
    const agreed = String((g && g.agreed) || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(agreed) || isNaN(Date.parse(agreed))) {
      throw new Error(where + ' (' + name + ') needs agreed: the date (YYYY-MM-DD) the artist said yes in writing. Set hidden: true until then.');
    }
    const tipUrl = String((g && g.tipUrl) || '').trim();
    if (!/^https:\/\/[^\s"'<>]+$/.test(tipUrl)) throw new Error(where + ' tipUrl must be an absolute https URL, got: ' + tipUrl);
    const scene = String((g && g.scene) || '').trim() || 'street';
    const performer = String((g && g.performer) || '').trim() || 'punk';
    if (SCENE_IDS.indexOf(scene) < 0) throw new Error(where + ' scene must be one of ' + SCENE_IDS.join(', ') + ', got: ' + scene);
    if (PERFORMERS.indexOf(performer) < 0) throw new Error(where + ' performer must be one of ' + PERFORMERS.join(', ') + ', got: ' + performer);
    const logo = String((g && g.logo) || '').trim();
    if (logo) {
      if (!/^\/site-img\/guests\/[A-Za-z0-9._-]+\.(svg|png|jpe?g|webp)$/i.test(logo)) throw new Error(where + ' logo must be an image in /site-img/guests/, got: ' + logo);
      if (!fs.existsSync(path.join(root, logo))) throw new Error(where + ' logo file not found: ' + logo);
    }
    const raw = Array.isArray(g.sessions) ? g.sessions : [];
    if (!raw.length) throw new Error(where + ' (' + name + ') needs at least one session. Set hidden: true until then.');
    out.push({
      name: name,
      collectiveId: cid,
      tipUrl: tipUrl,
      button: String(g.tipLabel || '').trim() || DEFAULT_BUTTON,
      scene: scene,
      performer: performer,
      logo: logo || null,
      palette: palette(g.palette),
      links: parseLinks(g.links, where),
      line: String(g.line || '').trim() || 'Tap the scene to hear ' + name + '.',
      sessions: applySetList(parseSessions(raw, where + '.sessions', root), g.setList, where)
    });
  });
  return out;
}

function tipJar(site, root) {
  const tip = tipLink(site);
  const j = (site && site.tipJar) || {};
  const raw = Array.isArray(j.sessions) ? j.sessions : [];
  if (!tip || !raw.length) return null;

  const scene = String(j.scene || '').trim() || 'street';
  const performer = String(j.performer || '').trim() || 'punk';
  if (SCENE_IDS.indexOf(scene) < 0) throw new Error('site.json tipJar.scene must be one of ' + SCENE_IDS.join(', ') + ', got: ' + scene);
  if (PERFORMERS.indexOf(performer) < 0) throw new Error('site.json tipJar.performer must be one of ' + PERFORMERS.join(', ') + ', got: ' + performer);

  const sessions = applySetList(parseSessions(raw, 'site.json tipJar.sessions', root), j.setList, 'site.json tipJar');
  return {
    heading: String(j.heading || '').trim() || DEFAULT_HEADING[scene],
    line: String(j.line || '').trim() || DEFAULT_LINE,
    button: String(j.button || '').trim() || DEFAULT_BUTTON,
    tip: tip,
    scene: scene,
    performer: performer,
    palette: palette(j.palette),
    guests: parseGuests(j.guests, root),
    sessions: sessions,
    newest: sessions.newest
  };
}

module.exports = { palette: palette, tipJar: tipJar, AUDIO_DIR: AUDIO_DIR };
