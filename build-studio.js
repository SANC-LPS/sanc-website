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
const SITE_URL = 'https://secondadamnewcreations.com';

// Blog posts, newest first, from the front matter of blog-src/posts/*.md (the same
// files Eleventy builds). gray-matter ships with Eleventy. A post with no title,
// date or excerpt is a problem: a card made from it would have a blank in it.
const matter = require('gray-matter');
const postsDir = path.join(ROOT, 'blog-src', 'posts');
const posts = [];
fs.readdirSync(postsDir).filter(function (f) { return /\.md$/.test(f); }).forEach(function (f) {
  const d = matter(fs.readFileSync(path.join(postsDir, f), 'utf8')).data || {};
  const slug = f.replace(/\.md$/, '');
  const when = d.date ? new Date(d.date) : null;
  if (!d.title || !when || isNaN(when.getTime()) || !d.excerpt) { problems.push('post "' + slug + '" needs a title, a date and an excerpt'); return; }
  posts.push({
    slug: slug, title: String(d.title), date: when.toISOString(),
    excerpt: String(d.excerpt).replace(/\s+/g, ' ').trim(),
    tags: (d.tags || []).filter(function (t) { return t !== 'post'; }),
    image: d.image || '', url: SITE_URL + '/blog/' + slug + '/'
  });
});
posts.sort(function (a, b) { return a.date < b.date ? 1 : -1; });

// BIR Open Mic: who has content on the set list right now (SANC first, then the published
// guests), straight from the same validated record the home page and /open-mic/ read.
// No jar (no tip link or no sessions) means no open mic card.
const openMic = { url: SITE_URL + '/open-mic/', artists: [] };
(function () {
  const jar = require('./lib/tipjar.js').tipJar(rd('site.json'), ROOT);
  if (!jar) return;
  const one = function (name, sessions) { return { name: name, songs: sessions.length, newest: sessions.newest.date, newestPretty: sessions.newest.pretty }; };
  openMic.artists.push(one(cfg.bandName, jar.sessions));
  jar.guests.forEach(function (g) { openMic.artists.push(one(g.name, g.sessions)); });
})();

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
  band: cfg.bandName, site: SITE_URL, handle: cfg.handle, cta: cfg.cta,
  hashtags: cfg.hashtags, merchHashtags: cfg.merchHashtags,
  albums: albums, products: products, posts: posts, openMic: openMic
}, null, 1).replace(/[\u007f-\uffff]/g, function (c) { return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4); }) + '\n';
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, json);
console.log('[studio] wrote studio/data.json -- ' + albums.length + ' album(s), ' + products.length + ' product(s), ' + posts.length + ' post(s)');
