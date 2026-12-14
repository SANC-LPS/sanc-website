// Writes studio/data.json, the facts the unlisted /studio/ content page reads.
//
// Build-time Node code -- it never reaches the browser. Nothing is invented:
// titles, years, covers, prices, links come from merch.json; track lists, release
// dates and types from music.json; hashtags, handle and call to action from
// tools/content/config.json. Lyrics are NOT copied here: the page reads
// lyric-video/lyrics.json (written by build-lyricvideo.js). Products that are not
// live or coming-soon are left out. Non-ASCII is written as \uXXXX (ASCII-only file).

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'studio', 'data.json');
const rd = function (f) { return JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); };
const cfg = rd('tools/content/config.json');
const merch = rd('merch.json');
const music = rd('music.json');
const problems = [];

const albums = [];
music.albums.forEach(function (m) {
  const a = (merch.albums || []).find(function (x) { return x.id === m.id; });
  if (!a) { problems.push('music.json album "' + m.id + '" has no record in merch.json'); return; }
  if (!a.cover) { problems.push('album "' + m.id + '" has no cover in merch.json'); return; }
  albums.push({
    id: m.id, title: a.title, year: a.year, cover: a.cover,
    releaseType: m.releaseType || '', releaseDate: m.releaseDate || '',
    smartUrl: a.smartUrl || '', tracks: m.tracks || []
  });
});

const products = [];
(merch.products || []).filter(function (p) { return p.status === 'live' || p.status === 'coming-soon'; })
  .forEach(function (p) {
    if (!p.images || !p.images.length) { problems.push('product "' + p.id + '" has no image'); return; }
    const al = (merch.albums || []).find(function (x) { return x.id === p.album; });
    products.push({
      id: p.id, name: p.name, price: p.price || '', status: p.status, image: p.images[0],
      description: p.description || '', etsyUrl: p.etsyUrl || '',
      albumId: p.album || '', albumTitle: al ? al.title : ''
    });
  });

if (problems.length) {
  console.error('[studio] ' + problems.join('\n[studio] '));
  process.exit(1);
}

const json = JSON.stringify({
  band: cfg.bandName, handle: cfg.handle, cta: cfg.cta,
  hashtags: cfg.hashtags, merchHashtags: cfg.merchHashtags,
  albums: albums, products: products
}, null, 1).replace(/[\u007f-\uffff]/g, function (c) { return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4); }) + '\n';
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, json);
console.log('[studio] wrote studio/data.json -- ' + albums.length + ' album(s), ' + products.length + ' product(s)');
