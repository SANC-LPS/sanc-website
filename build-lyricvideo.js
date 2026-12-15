// Writes lyric-video/lyrics.json, the lyrics and album facts the phone lyric-video
// page (lyric-video/index.html) reads.
//
// Build-time Node code -- it never reaches the browser. Nothing is invented: the
// words come only from tools/content/lyrics/<album-id>/<track-slug>.txt (stanzas
// separated by a blank line), and titles, track order and covers come from
// merch.json and music.json. A track with no lyrics file is simply left out.
// Non-ASCII characters are written as \uXXXX so the file is ASCII-only.

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'lyric-video', 'lyrics.json');
const LYRICS = path.join(ROOT, 'tools', 'content', 'lyrics');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'content', 'config.json'), 'utf8'));
const merch = JSON.parse(fs.readFileSync(path.join(ROOT, 'merch.json'), 'utf8'));
const music = JSON.parse(fs.readFileSync(path.join(ROOT, 'music.json'), 'utf8'));

const SITE_URL = 'https://secondadamnewcreations.com';
const slug = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
const problems = [];

const albums = [];
music.albums.forEach(function (m) {
  const a = (merch.albums || []).find(function (x) { return x.id === m.id; });
  if (!a) { problems.push('music.json album "' + m.id + '" has no record in merch.json'); return; }
  if (!a.cover) { problems.push('album "' + m.id + '" has no cover in merch.json'); return; }
  const tracks = [];
  (m.tracks || []).forEach(function (name) {
    const f = path.join(LYRICS, m.id, slug(name) + '.txt');
    if (!fs.existsSync(f)) return;
    const stanzas = fs.readFileSync(f, 'utf8').replace(/\r/g, '').split(/\n\s*\n/)
      .map(function (s) { return s.trim(); }).filter(Boolean);
    if (stanzas.length) tracks.push({ name: name, slug: slug(name), stanzas: stanzas });
  });
  if (tracks.length) {
    // Facts for the end card and the post text. Each is left out when the data has none.
    const rec = { id: m.id, title: a.title, cover: a.cover };
    if (a.year) rec.year = a.year;
    if (a.smartUrl) rec.smartUrl = a.smartUrl;
    if (m.artCredit) rec.artCredit = m.artCredit;
    rec.pageUrl = SITE_URL + '/music/' + m.id + '/';
    rec.tracks = tracks;
    albums.push(rec);
  }
});

if (problems.length) {
  console.error('[lyric-video] ' + problems.join('\n[lyric-video] '));
  process.exit(1);
}

const json = JSON.stringify({ band: cfg.bandName, site: SITE_URL, handle: cfg.handle || '', hashtags: cfg.hashtags || [], credit: cfg.credit || '', albums: albums }, null, 1)
  .replace(/[\u007f-\uffff]/g, function (c) { return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4); }) + '\n';
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, json);
console.log('[lyric-video] wrote lyric-video/lyrics.json -- ' + albums.length + ' album(s), ' +
  albums.reduce(function (n, a) { return n + a.tracks.length; }, 0) + ' track(s) with lyrics');
