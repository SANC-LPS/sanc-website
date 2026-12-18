// The busker's guitar-case tip jar on the home page.
//
// site.json owns the record:
//   tipJar: { heading, line, button, scene, performer, sessions: [ { title, file, date } ] }
// scene is street (default), coffee or church; performer is punk (default), emo, skater or metal
// and only matters in the indoor rooms.
// plus the existing tip: { url, label }. The jar renders only when tip.url is
// set (it is a front for that link) AND there is at least one session. Either
// missing means nothing renders: no empty case, no dead player. A session that
// is set but broken (no title, bad date, audio file not on disk) stops the build,
// because a broken player is worse than a loud failure Abe can fix in one edit.
//
// Audio files live in site-audio/ and are named by `file` (just the name).

const fs = require('fs');
const path = require('path');
const { tipLink } = require('./tip.js');
const { SCENE_IDS, PERFORMERS } = require('./tipjar-scenes.js');

const DEFAULT_HEADING = { street: 'Fresh from the street corner', coffee: 'Fresh from the coffee shop', church: 'Fresh from the church' };
const DEFAULT_LINE = 'Tap the case and you will be listening to Second Adam & the New Creations, live and acoustic, coffee-shop style: songs from the albums, new ones, a hymn now and then. It keeps playing until you stop it or leave the site. Free, and tips are optional.';
// the street corner has a guitar case to tap; the indoor rooms are tapped as a picture
const caseLine = function (scene, line) { return scene === 'street' ? line : line.replace('Tap the case', 'Tap the picture'); };
const DEFAULT_BUTTON = 'Tip if you like it';
const AUDIO_DIR = 'site-audio';
const AUDIO_EXT = /\.(mp3|m4a|ogg|wav)$/i;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function prettyDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return MONTHS[parseInt(m[2], 10) - 1] + ' ' + parseInt(m[3], 10) + ', ' + m[1];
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

  const sessions = raw.map(function (s, i) {
    const where = 'site.json tipJar.sessions[' + i + ']';
    const title = String((s && s.title) || '').trim();
    // the CMS stores an uploaded file as '/site-audio/name.mp3'; accept that as well as 'name.mp3'
    const file = String((s && s.file) || '').trim().replace(new RegExp('^/' + AUDIO_DIR + '/'), '');
    const date = String((s && s.date) || '').trim();
    if (!title) throw new Error(where + ' needs a title');
    if (!AUDIO_EXT.test(file) || /[\/\\]/.test(file)) {
      throw new Error(where + ' file must be a plain .mp3/.m4a/.ogg/.wav file name in ' + AUDIO_DIR + '/, got: ' + file);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) {
      throw new Error(where + ' date must be YYYY-MM-DD, got: ' + date);
    }
    if (!fs.existsSync(path.join(root, AUDIO_DIR, file))) {
      throw new Error(where + ' audio file not found: ' + AUDIO_DIR + '/' + file);
    }
    return { title: title, src: '/' + AUDIO_DIR + '/' + file, date: date, pretty: prettyDate(date) };
  });
  // newest first; same-day sessions keep the order they were written in
  sessions.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });

  return {
    heading: String(j.heading || '').trim() || DEFAULT_HEADING[scene],
    line: String(j.line || '').trim() || caseLine(scene, DEFAULT_LINE),
    button: String(j.button || '').trim() || DEFAULT_BUTTON,
    tip: tip,
    scene: scene,
    performer: performer,
    sessions: sessions,
    newest: sessions[0]
  };
}

module.exports = { tipJar: tipJar, AUDIO_DIR: AUDIO_DIR };
