// Instagram content generator. Local tool, no dependencies, no network.
// See tools/content/README.md.
//
//   node tools/content.js list
//   node tools/content.js album <album-id>
//   node tools/content.js product <product-id>
//   node tools/content.js lyric <album-id> "<track name>" [--stanza N]
//   node tools/content.js all
//   options: --no-png  --out <dir>
//
// Facts (titles, tracks, dates, prices, links) come only from merch.json,
// music.json and site.json. Style (hashtags, CTA) comes from content/config.json.

const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const ROOT = path.join(__dirname, '..');
const read = function (f) { return JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); };
const merch = read('merch.json');
const music = read('music.json');
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'content', 'config.json'), 'utf8'));

const args = process.argv.slice(2);
function flag(name) { const i = args.indexOf(name); if (i < 0) return null; return args.splice(i, 1)[0]; }
function opt(name) { const i = args.indexOf(name); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; }
const NO_PNG = !!flag('--no-png');
const OUT = path.resolve(opt('--out') || path.join(__dirname, 'content-out'));
const STANZA = parseInt(opt('--stanza') || '1', 10);

const albums = merch.albums.filter(function (a) { return music.albums.some(function (m) { return m.id === a.id; }); })
  .map(function (a) { return Object.assign({}, a, music.albums.find(function (m) { return m.id === a.id; })); });
const products = merch.products.filter(function (p) { return p.status === 'live' || p.status === 'coming-soon'; });

function die(msg) { console.error('[content] ' + msg); process.exit(1); }
const esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
const slug = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function dateInfo(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  return { text: MONTHS[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1], out: d <= today };
}

function dataUri(rel) {
  const f = path.join(ROOT, rel);
  if (!fs.existsSync(f)) die('missing image ' + rel);
  const ext = path.extname(f).slice(1).toLowerCase().replace('jpg', 'jpeg');
  return 'data:image/' + ext + ';base64,' + fs.readFileSync(f).toString('base64');
}

// --- cards -----------------------------------------------------------------
const SIZES = { feed: [1080, 1350], story: [1080, 1920] };

function cardHtml(size, inner, bgImage) {
  const wh = SIZES[size];
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>card</title>\n' +
    '<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Special+Elite&family=IM+Fell+English:ital@0;1&display=swap" rel="stylesheet">\n<style>\n' +
    '*{box-sizing:border-box;margin:0;padding:0}html,body{width:' + wh[0] + 'px;height:' + wh[1] + 'px;overflow:hidden;background:#0d0d0b}\n' +
    '.card{position:relative;width:' + wh[0] + 'px;height:' + wh[1] + 'px;background:#0d0d0b;color:#e8e0cc;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:90px 80px;gap:36px;overflow:hidden}\n' +
    (bgImage ? '.bg{position:absolute;inset:-40px;background:url(' + bgImage + ') center/cover;filter:blur(28px) brightness(.32)}\n' : '') +
    '.card>*:not(.bg){position:relative}\n' +
    '.d{font-family:"Bebas Neue",Impact,sans-serif;letter-spacing:.04em;line-height:.95}\n' +
    '.t{font-family:"Special Elite","Courier New",monospace}\n' +
    '.gold{color:#e8b84b}.big{font-size:150px}.mid{font-size:84px}.sm{font-size:40px;letter-spacing:.18em}\n' +
    '.cover{width:760px;height:760px;object-fit:cover;box-shadow:0 30px 80px rgba(0,0,0,.7);border:2px solid rgba(232,184,75,.35)}\n' +
    '.prod{width:800px;height:800px;object-fit:contain;background:#16160f;border:2px solid rgba(232,184,75,.35)}\n' +
    '.list{font-family:"Special Elite","Courier New",monospace;font-size:50px;line-height:1.5;text-align:left;max-width:860px}\n' +
    '.list span{color:#e8b84b;margin-right:22px}\n' +
    '.lyric{font-family:"IM Fell English",Georgia,serif;font-style:italic;line-height:1.35;max-width:880px}\n' +
    '.rule{width:120px;height:3px;background:#e8b84b}\n' +
    '</style></head><body><div class="card">' + (bgImage ? '<div class="bg"></div>' : '') + inner + '</div></body></html>';
}

const cta = function () { return '<div class="d gold sm">' + esc(cfg.cta.toUpperCase()) + '</div>'; };
const band = function () { return '<div class="t" style="font-size:34px;opacity:.85">' + esc(cfg.bandName) + '</div>'; };

function status(a) {
  const di = dateInfo(a.releaseDate);
  return { di: di, label: di ? (di.out ? 'OUT NOW' : 'COMING ' + di.text.toUpperCase()) : '' };
}

// --- captions --------------------------------------------------------------
const tags = function (list) { return (list || cfg.hashtags).join(' '); };

function albumCaptions(a) {
  const s = status(a);
  const kind = a.releaseType || 'release';
  const when = s.di ? (s.di.out ? 'Out now' : 'Coming ' + s.di.text) : '';
  const head = a.title + ' \u2014 the ' + a.year + ' ' + kind + ' from ' + cfg.bandName + '.' + (when ? ' ' + when + '.' : '');
  const list = a.tracks.map(function (t, i) { return (i + 1) + '. ' + t; }).join('\n');
  const link = a.smartUrl ? '\nStream / buy: ' + a.smartUrl + ' (paste in bio)' : '';
  return {
    'announce-short': head + '\n\n' + cfg.cta + '.\n\n' + tags(),
    'announce-full': head + '\n\n' + a.tracks.length + ' songs:\n' + list + '\n\n' + cfg.cta + '.' + link + '\n\n' + tags()
  };
}

function reelOutline(a) {
  const s = status(a);
  const beats = ['0-2s  Hook text: ' + a.title.toUpperCase() + (s.label ? ' \u2014 ' + s.label : ''),
    '2-5s  Show the cover art (' + a.cover + ')'];
  a.tracks.slice(0, 4).forEach(function (t, i) { beats.push((5 + i * 2) + '-' + (7 + i * 2) + 's  On-screen: "' + t + '"'); });
  beats.push('end   On-screen: ' + cfg.cta + ' \u2014 ' + cfg.bandName);
  return 'REEL OUTLINE (' + a.title + ')\nOn-screen text only; add your own audio from the release.\n\n' + beats.join('\n') + '\n';
}

function productCaption(p) {
  const album = merch.albums.find(function (a) { return a.id === p.album; });
  const soon = p.status === 'coming-soon';
  const line = p.name + (album && album.id !== 'sanc' ? ' \u2014 ' + album.title : '') + (p.price ? ' \u2014 ' + p.price : '') + (soon ? ' (coming soon)' : '');
  const body = (p.description ? '\n\n' + p.description : '');
  return {
    'merch-short': line + '\n\n' + (soon ? 'Coming soon.' : cfg.cta + '.') + '\n\n' + tags(cfg.merchHashtags),
    'merch-full': line + body + '\n\n' + (soon ? 'Coming soon.' : 'Shop: ' + cfg.cta.toLowerCase() + (p.etsyUrl ? ' \u2014 ' + p.etsyUrl : '') + '.') + '\n\n' + tags(cfg.merchHashtags)
  };
}

// --- writing & rendering ---------------------------------------------------
const written = [];
function put(dir, name, text) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name), text); }

function chromePath() {
  const cands = [process.env.CHROME_PATH, 'google-chrome', 'chromium', 'chromium-browser', 'chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean);
  for (const c of cands) {
    if (c.indexOf('/') >= 0 || c.indexOf('\\') >= 0) { if (fs.existsSync(c)) return c; continue; }
    const r = cp.spawnSync(process.platform === 'win32' ? 'where' : 'which', [c]);
    if (r.status === 0) return c;
  }
  return null;
}
const CHROME = NO_PNG ? null : chromePath();
let warned = false;

function card(dir, name, size, inner, bg) {
  const html = path.join(dir, name + '.html');
  put(dir, name + '.html', cardHtml(size, inner, bg));
  let png = null;
  if (CHROME) {
    png = path.join(dir, name + '.png');
    const wh = SIZES[size];
    const r = cp.spawnSync(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
      '--force-device-scale-factor=1', '--virtual-time-budget=4000', '--window-size=' + wh[0] + ',' + wh[1],
      '--screenshot=' + png, 'file://' + html], { timeout: 60000 });
    if (r.status !== 0 || !fs.existsSync(png)) { console.error('[content] render failed for ' + name); png = null; }
  } else if (!NO_PNG && !warned) {
    warned = true;
    console.error('[content] no Chrome/Chromium found (set CHROME_PATH): writing HTML cards only.');
  }
  written.push(path.relative(OUT, png || html));
}

function albumPack(a) {
  const dir = path.join(OUT, 'album-' + a.id);
  const s = status(a);
  const cover = dataUri(a.cover);
  card(dir, 'announce-feed', 'feed',
    '<img class="cover" src="' + cover + '">' +
    '<div class="d gold big">' + esc(a.title.toUpperCase()) + '</div>' +
    '<div class="d sm">' + esc((a.releaseType || '') + (s.label ? ' \u00b7 ' + s.label : '')) + '</div>' + band());
  card(dir, 'tracklist-feed', 'feed',
    '<div class="d gold mid">' + esc(a.title.toUpperCase()) + '</div><div class="rule"></div>' +
    '<div class="list">' + a.tracks.map(function (t, i) { return '<div><span>' + (i + 1) + '</span>' + esc(t) + '</div>'; }).join('') + '</div>' +
    cta(), cover);
  card(dir, 'announce-story', 'story',
    '<img class="cover" src="' + cover + '">' +
    '<div class="d gold big">' + esc(a.title.toUpperCase()) + '</div>' +
    '<div class="d sm">' + esc(s.label || (a.releaseType || '')) + '</div>' + band() + cta());
  a.tracks.forEach(function (t, i) {
    card(path.join(dir, 'tracks'), String(i + 1).padStart(2, '0') + '-' + slug(t) + '-feed', 'feed',
      '<img class="cover" src="' + cover + '">' +
      '<div class="d gold big" style="font-size:' + (t.length > 22 ? 96 : 130) + 'px">' + esc(t.toUpperCase()) + '</div>' +
      '<div class="d sm">FROM ' + esc(a.title.toUpperCase()) + '</div>' + cta());
  });
  const caps = albumCaptions(a);
  Object.keys(caps).forEach(function (k) { put(dir, 'caption-' + k + '.txt', caps[k] + '\n'); });
  put(dir, 'reel-outline.txt', reelOutline(a));
  console.log('[album] ' + a.id + ': 3 cards + ' + a.tracks.length + ' track cards, 2 captions, reel outline');
}

function productPack(p) {
  const dir = path.join(OUT, 'product-' + p.id);
  const img = dataUri(p.images[0]);
  const soon = p.status === 'coming-soon';
  const inner = '<img class="prod" src="' + img + '">' +
    '<div class="d gold" style="font-size:' + (p.name.length > 26 ? 80 : 110) + 'px">' + esc(p.name.toUpperCase()) + '</div>' +
    '<div class="d sm">' + esc(soon ? 'COMING SOON' : (p.price || '')) + '</div>';
  card(dir, 'merch-feed', 'feed', inner + band());
  card(dir, 'merch-story', 'story', inner + band() + (soon ? '' : cta()));
  const caps = productCaption(p);
  Object.keys(caps).forEach(function (k) { put(dir, 'caption-' + k + '.txt', caps[k] + '\n'); });
  console.log('[product] ' + p.id + ': 2 cards, 2 captions' + (p.price ? ' (price ' + p.price + ' from merch.json)' : ''));
}

function lyricPack(albumId, trackName) {
  const a = albums.find(function (x) { return x.id === albumId; });
  if (!a) die('unknown album "' + albumId + '". Try: ' + albums.map(function (x) { return x.id; }).join(', '));
  const track = a.tracks.find(function (t) { return slug(t) === slug(trackName); });
  if (!track) die('"' + trackName + '" is not a track on ' + a.title + '. Tracks: ' + a.tracks.join(' | '));
  const f = path.join(__dirname, 'content', 'lyrics', a.id, slug(track) + '.txt');
  if (!fs.existsSync(f)) die('no lyrics file. Add the text at ' + path.relative(ROOT, f) + ' (stanzas separated by a blank line). Lyrics are never invented.');
  const stanzas = fs.readFileSync(f, 'utf8').replace(/\r/g, '').split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean);
  if (STANZA < 1 || STANZA > stanzas.length) die('stanza ' + STANZA + ' out of range; the file has ' + stanzas.length);
  const text = stanzas[STANZA - 1];
  const dir = path.join(OUT, 'lyric-' + a.id + '-' + slug(track) + '-' + STANZA);
  const cover = dataUri(a.cover);
  const n = text.length, fs_ = n > 220 ? 52 : n > 140 ? 62 : 76;
  const inner = '<div class="lyric" style="font-size:' + fs_ + 'px">' + esc(text).replace(/\n/g, '<br>') + '</div><div class="rule"></div>' +
    '<div class="d gold sm">' + esc(track.toUpperCase()) + ' \u2014 ' + esc(a.title.toUpperCase()) + '</div>' + band();
  card(dir, 'lyric-feed', 'feed', inner, cover);
  card(dir, 'lyric-story', 'story', inner + cta(), cover);
  put(dir, 'caption.txt', '\u201c' + text + '\u201d\n\n\u2014 ' + track + ', from ' + a.title + ' by ' + cfg.bandName + '\n\n' + cfg.cta + '.\n\n' + tags() + '\n');
  console.log('[lyric] ' + track + ' stanza ' + STANZA + '/' + stanzas.length);
}

function gallery() {
  if (!fs.existsSync(OUT)) return;
  const dirs = [];
  (function walk(d) {
    const ents = fs.readdirSync(d, { withFileTypes: true });
    if (ents.some(function (e) { return e.isFile() && /^caption.*\.txt$|\.png$|-feed\.html$/.test(e.name); })) dirs.push(d);
    ents.filter(function (e) { return e.isDirectory(); }).forEach(function (e) { walk(path.join(d, e.name)); });
  })(OUT);
  const body = dirs.sort().map(function (d) {
    const rel = path.relative(OUT, d).split(path.sep).join('/');
    const files = fs.readdirSync(d);
    const imgs = files.filter(function (f) { return /\.png$/.test(f); });
    const htmls = files.filter(function (f) { return /\.html$/.test(f) && !imgs.includes(f.replace(/\.html$/, '.png')); });
    const caps = files.filter(function (f) { return /\.txt$/.test(f); });
    return '<section><h2>' + esc(rel) + '</h2><div class="row">' +
      imgs.map(function (f) { return '<a href="' + esc(rel + '/' + f) + '" download><img src="' + esc(rel + '/' + f) + '"></a>'; }).join('') +
      htmls.map(function (f) { return '<a href="' + esc(rel + '/' + f) + '">' + esc(f) + '</a>'; }).join(' ') + '</div>' +
      caps.map(function (f) { return '<h3>' + esc(f) + '</h3><pre>' + esc(fs.readFileSync(path.join(d, f), 'utf8')) + '</pre>'; }).join('') + '</section>';
  }).join('\n');
  fs.writeFileSync(path.join(OUT, 'index.html'), '<!DOCTYPE html><meta charset="utf-8"><title>SANC content</title><style>' +
    'body{background:#0d0d0b;color:#e8e0cc;font:16px "Courier New",monospace;padding:2rem;max-width:1200px;margin:auto}h2{color:#e8b84b}' +
    '.row{display:flex;flex-wrap:wrap;gap:12px}.row img{height:320px;border:1px solid #e8b84b55}pre{white-space:pre-wrap;background:#16160f;padding:1rem;user-select:all}a{color:#e8b84b}</style>' +
    '<h1>SANC content</h1><p>Click a caption to select it; click an image to download.</p>' + body);
}

// --- commands --------------------------------------------------------------
const cmd = args.shift();
if (cmd === 'list') {
  console.log('Albums:   ' + albums.map(function (a) { return a.id; }).join(', '));
  console.log('Products: ' + products.map(function (p) { return p.id + ' (' + p.status + ')'; }).join(', '));
  const ld = path.join(__dirname, 'content', 'lyrics');
  const lf = []; fs.readdirSync(ld, { withFileTypes: true }).forEach(function (d) {
    if (d.isDirectory()) fs.readdirSync(path.join(ld, d.name)).forEach(function (f) { if (/\.txt$/.test(f)) lf.push(d.name + '/' + f); });
  });
  console.log('Lyrics:   ' + (lf.length ? lf.join(', ') : 'none added yet (see tools/content/README.md)'));
  process.exit(0);
} else if (cmd === 'album') {
  const a = albums.find(function (x) { return x.id === args[0]; });
  if (!a) die('unknown album. Try: ' + albums.map(function (x) { return x.id; }).join(', '));
  albumPack(a);
} else if (cmd === 'product') {
  const p = products.find(function (x) { return x.id === args[0]; });
  if (!p) die('unknown or retired product "' + args[0] + '". Run: list');
  productPack(p);
} else if (cmd === 'lyric') {
  if (args.length < 2) die('usage: lyric <album-id> "<track name>" [--stanza N]');
  lyricPack(args[0], args[1]);
} else if (cmd === 'all') {
  albums.forEach(albumPack); products.forEach(productPack);
} else {
  die('usage: list | album <id> | product <id> | lyric <album-id> "<track>" [--stanza N] | all   [--no-png] [--out dir]');
}
gallery();
console.log('[content] ' + written.length + ' file(s) in ' + OUT + (written.length ? '\n[content] open ' + path.join(OUT, 'index.html') : ''));
