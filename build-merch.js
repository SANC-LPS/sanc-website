// Generates merch/index.html from merch.json.
//
// Build-time Node code, like .eleventy.js -- this never reaches the browser,
// so the site's client-side rules (no template literals, ASCII-only) do not
// apply here. Eleventy's input dir is blog-src, so the merch page is not part
// of that pipeline; this script owns it instead.
//
// Adding, repricing, retiring or reviving a product is a merch.json edit only.

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DATA = path.join(ROOT, 'merch.json');
const OUT = path.join(ROOT, 'merch', 'index.html');

const VISIBLE = ['live', 'coming-soon'];
const STATUSES = ['live', 'coming-soon', 'retired'];

// --- load + validate -----------------------------------------------------
const data = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const albums = (data.albums || []).slice().sort(byOrder);
const products = (data.products || []).slice().sort(byOrder);
const albumIds = new Set(albums.map(function (a) { return a.id; }));
const seen = new Set();
const problems = [];

// Every link an album can carry, in render order. A slot whose URL is an empty
// string is simply absent: no button, no placeholder. Nothing is ever defaulted
// or guessed -- an unknown link stays empty in merch.json until someone has it.
const STREAM_SERVICES = [
  { key: 'spotify', label: 'Spotify' },
  { key: 'apple', label: 'Apple Music' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'bandcamp', label: 'Bandcamp' },
  { key: 'soundcloud', label: 'SoundCloud' }
];

function albumLinks(a) {
  const out = [];
  if (a.digitalUrl) {
    out.push({ key: 'digitalUrl', label: 'Buy digital', url: a.digitalUrl, kind: 'primary' });
  }
  // One smart link that both streams and buys; the label says so, rather than
  // promising a storefront the link does not go straight to.
  if (a.smartUrl) {
    out.push({ key: 'smartUrl', label: 'Stream / Buy', url: a.smartUrl, kind: 'primary' });
  }
  STREAM_SERVICES.forEach(function (sv) {
    const url = (a.stream || {})[sv.key];
    if (url) out.push({ key: 'stream.' + sv.key, label: sv.label, url: url, kind: 'service' });
  });
  return out;
}

// Site-level support block, rendered once under the last album section.
const support = (function () {
  const raw = data.support || {};
  const buttons = [];
  if (raw.bandcampUrl) {
    buttons.push({ key: 'bandcampUrl', label: 'Buy on Bandcamp', url: raw.bandcampUrl });
  }
  if (raw.tipUrl) buttons.push({ key: 'tipUrl', label: 'Tip or gift', url: raw.tipUrl });
  return {
    heading: raw.heading || 'Support the artist',
    note: raw.note || '',
    buttons: buttons
  };
})();

products.forEach(function (p) {
  if (seen.has(p.id)) problems.push('duplicate product id: ' + p.id);
  seen.add(p.id);
  if (!albumIds.has(p.album)) problems.push(p.id + ': unknown album "' + p.album + '"');
  if (STATUSES.indexOf(p.status) === -1) problems.push(p.id + ': bad status "' + p.status + '"');
  if (!p.images || !p.images.length) problems.push(p.id + ': no images');
  (p.images || []).forEach(function (src) {
    if (!fs.existsSync(path.join(ROOT, src.replace(/^\//, '')))) {
      problems.push(p.id + ': missing image ' + src);
    }
  });
  if (p.status === 'live' && !p.etsyUrl) problems.push(p.id + ': live but no etsyUrl');
});
albums.forEach(function (a) {
  if (a.cover && !fs.existsSync(path.join(ROOT, a.cover.replace(/^\//, '')))) {
    problems.push('album ' + a.id + ': missing cover ' + a.cover);
  }
  albumLinks(a).forEach(function (l) {
    if (!/^https:\/\//.test(l.url)) {
      problems.push('album ' + a.id + ': ' + l.key + ' must be an https URL');
    }
  });
});
support.buttons.forEach(function (b) {
  if (!/^https:\/\//.test(b.url)) problems.push('support: ' + b.key + ' must be an https URL');
});
if (problems.length) {
  console.error('[merch] merch.json is not valid:');
  problems.forEach(function (m) { console.error('  - ' + m); });
  process.exit(1);
}

function byOrder(a, b) {
  const d = (a.sortOrder || 0) - (b.sortOrder || 0);
  return d !== 0 ? d : String(a.id).localeCompare(String(b.id));
}

// Escapes text that goes into an attribute or a text node. `description` is
// intentionally NOT escaped: it is repo-owned copy and may carry a credit link.
function esc(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// --- render --------------------------------------------------------------
function productCard(p, album) {
  const flip = p.images.length > 1;
  const lines = [];
  lines.push('  <div class="product-card">');
  lines.push('    <div class="product-art"' +
    (flip ? ' onclick="this.classList.toggle(\'showing-back\')"' : '') + '>');
  lines.push('      <div class="flip-inner">');
  p.images.slice(0, 2).forEach(function (src, i) {
    lines.push('        <img class="' + (i === 0 ? 'front' : 'back') + '" src="' + esc(src) +
      '" alt="' + esc(p.name) + (flip ? (i === 0 ? ' front' : ' back') : '') +
      '" width="1000" height="1000" loading="lazy" decoding="async">');
  });
  lines.push('      </div>');
  if (flip) lines.push('      <span class="flip-hint">Tap to flip</span>');
  lines.push('    </div>');
  lines.push('    <div class="product-info">');
  lines.push('      <p class="product-category">' + esc(album.title) +
    (album.year ? ' &mdash; ' + album.year : '') + '</p>');
  lines.push('      <p class="product-name">' + esc(p.name) + '</p>');
  if (p.description) lines.push('      <p class="product-credit">' + p.description + '</p>');
  if (p.price) {
    lines.push('      <p class="product-price">' + esc(p.price) + '</p>');
  } else {
    lines.push('      <div class="price-tbd"></div>');
  }
  if (p.status === 'live') {
    lines.push('      <a href="' + esc(p.etsyUrl) +
      '" target="_blank" rel="noopener" class="btn-buy">Shop on Etsy &rarr;</a>');
  } else {
    lines.push('      <p class="btn-soon">Coming soon</p>');
  }
  lines.push('    </div>');
  lines.push('  </div>');
  return lines.join('\n');
}

// A row of compact link buttons. Returns '' when there is nothing to link to,
// and the '' is dropped by the .filter(Boolean) on the caller's line array.
function linkRow(links, cls, lead) {
  if (!links.length) return '';
  const lines = ['  <div class="' + cls + '">'];
  if (lead) lines.push('    <span class="link-lead">' + lead + '</span>');
  links.forEach(function (l) {
    lines.push('    <a class="album-btn' + (l.kind === 'service' ? ' svc' : '') +
      '" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a>');
  });
  lines.push('  </div>');
  return lines.join('\n');
}

function albumSection(album, items) {
  const head = [
    '<section class="album-section" id="album-' + esc(album.id) + '">',
    '  <header class="album-head">',
    '    <img class="album-cover" src="' + esc(album.cover) + '" alt="' + esc(album.title) +
      ' cover art" width="120" height="120" loading="lazy" decoding="async">',
    '    <div class="album-meta">',
    '      <h2>' + esc(album.title) + '</h2>',
    (album.year ? '      <p class="album-year">' + album.year + '</p>' : ''),
    '    </div>',
    '  </header>',
    linkRow(albumLinks(album), 'album-links', 'Listen'),
    '  <div class="merch-grid">'
  ].filter(Boolean);
  const body = items.map(function (p) { return productCard(p, album); });
  return head.concat(body, ['  </div>', '</section>']).join('\n');
}

const sections = [];
let shownCount = 0;
albums.forEach(function (a) {
  const items = products.filter(function (p) {
    return p.album === a.id && VISIBLE.indexOf(p.status) !== -1;
  });
  if (!items.length) return;              // empty album sections never render
  shownCount += items.length;
  sections.push(albumSection(a, items));
});

const supportBlock = support.buttons.length ? [
  '<section class="support-block">',
  '  <h2>' + esc(support.heading) + '</h2>',
  (support.note ? '  <p>' + esc(support.note) + '</p>' : ''),
  linkRow(support.buttons.map(function (b) {
    return { url: b.url, label: b.label, kind: 'primary' };
  }), 'support-links', ''),
  '</section>'
].filter(Boolean).join('\n') : '';

const liveCount = products.filter(function (p) { return p.status === 'live'; }).length;
const soonCount = products.filter(function (p) { return p.status === 'coming-soon'; }).length;
const DESC = 'Official Second Adam &amp; the New Creations merch, grouped by release: ' +
  'the Great Peace line and the Able to Enable CD.';

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Merch — Second Adam & the New Creations</title>
<link rel="icon" href="/site-img/favicon.ico" sizes="48x48">
<link rel="icon" href="/site-img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" sizes="180x180" href="/site-img/apple-touch-icon.png">
<link rel="manifest" href="/site-img/site.webmanifest">
<meta name="description" content="${DESC}">
<link rel="canonical" href="https://secondadamnewcreations.com/merch/">
<meta property="og:site_name" content="Second Adam &amp; the New Creations">
<meta property="og:type" content="website">
<meta property="og:title" content="Merch &mdash; Second Adam &amp; the New Creations">
<meta property="og:description" content="${DESC}">
<meta property="og:url" content="https://secondadamnewcreations.com/merch/">
<meta property="og:image" content="https://secondadamnewcreations.com/site-img/og-sanc.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Second Adam &amp; the New Creations merch">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Merch &mdash; Second Adam &amp; the New Creations">
<meta name="twitter:description" content="${DESC}">
<meta name="twitter:image" content="https://secondadamnewcreations.com/site-img/og-sanc.jpg">
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=Special+Elite&family=IM+Fell+English:ital@0;1&display=swap" rel="stylesheet">
<style>
  :root {
    --ink: #0d0d0b;
    --gold: #e8b84b;
    --amber: #c8872a;
    --parchment: #e8e0cc;
    --muted: #8a8070;
    --charcoal: #1a1a18;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { background: var(--ink); color: var(--parchment); font-family: 'IM Fell English', serif; min-height: 100vh; }

  nav {
    display: flex; align-items: center; justify-content: space-between;
    padding: 1.25rem 2.5rem; border-bottom: 1px solid rgba(232,184,75,0.15);
    position: sticky; top: 0; background: var(--ink); z-index: 100;
  }
  .nav-logo { display: flex; flex-direction: column; line-height: 1; text-decoration: none; }
  .nav-logo .mark { font-family: 'Bebas Neue', sans-serif; font-size: 1.75rem; color: var(--gold); letter-spacing: 0.08em; }
  .nav-logo .sub { font-family: 'Special Elite', cursive; font-size: 0.55rem; color: var(--parchment); letter-spacing: 0.18em; margin-top: 2px; }
  .nav-links { display: flex; gap: 2rem; list-style: none; }
  .nav-links a { font-family: 'Special Elite', cursive; font-size: 0.75rem; letter-spacing: 0.12em; color: var(--muted); text-decoration: none; text-transform: uppercase; transition: color 0.2s; }
  .nav-links a:hover, .nav-links a.active { color: var(--gold); }

  .merch-header { text-align: center; padding: 4rem 2rem 2.5rem; border-bottom: 1px solid rgba(232,184,75,0.1); }
  .merch-header h1 { font-family: 'Bebas Neue', sans-serif; font-size: clamp(3rem, 8vw, 6rem); color: var(--gold); letter-spacing: 0.12em; line-height: 1; }
  .merch-header .sub { font-family: 'Special Elite', cursive; font-size: 0.65rem; letter-spacing: 0.3em; color: var(--muted); text-transform: uppercase; margin-top: 0.5rem; }

  /* One section per release. */
  .album-section { max-width: 1200px; margin: 0 auto; padding: 3rem 2rem 1rem; }
  .album-section + .album-section { border-top: 1px solid rgba(232,184,75,0.1); }
  .album-head { display: flex; align-items: center; gap: 1.25rem; margin-bottom: 1.75rem; }
  .album-cover { width: 120px; height: 120px; object-fit: cover; flex: none; border: 1px solid rgba(232,184,75,0.25); }
  .album-meta h2 { font-family: 'Bebas Neue', sans-serif; font-size: clamp(1.8rem, 4vw, 2.6rem); color: var(--gold); letter-spacing: 0.1em; line-height: 1; font-weight: 400; }
  .album-year { font-family: 'Special Elite', cursive; font-size: 0.65rem; letter-spacing: 0.25em; color: var(--muted); margin-top: 0.5rem; }

  /* Music + support links: compact pills, lighter than the product Buy button
     so they read as secondary to the merch the page is actually for. */
  .album-links, .support-links { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin-bottom: 1.75rem; }
  .link-lead { font-family: 'Special Elite', cursive; font-size: 0.6rem; letter-spacing: 0.25em; color: var(--muted); text-transform: uppercase; margin-right: 0.25rem; }
  .album-btn { display: inline-block; padding: 0.45rem 0.9rem; border: 1px solid var(--gold); color: var(--gold); font-family: 'Special Elite', cursive; font-size: 0.62rem; letter-spacing: 0.16em; text-transform: uppercase; text-decoration: none; white-space: nowrap; transition: background 0.2s, color 0.2s, border-color 0.2s; }
  .album-btn:hover { background: var(--gold); color: var(--ink); }
  .album-btn.svc { border-color: rgba(138,128,112,0.5); color: var(--muted); }
  .album-btn.svc:hover { border-color: var(--gold); background: var(--gold); color: var(--ink); }

  .support-block { max-width: 1200px; margin: 0 auto; padding: 2.5rem 2rem 0.5rem; border-top: 1px solid rgba(232,184,75,0.1); }
  .support-block h2 { font-family: 'Bebas Neue', sans-serif; font-size: clamp(1.5rem, 3vw, 2rem); color: var(--gold); letter-spacing: 0.1em; font-weight: 400; line-height: 1; }
  .support-block p { font-family: 'IM Fell English', serif; font-style: italic; font-size: 0.85rem; color: var(--muted); margin: 0.6rem 0 1.1rem; }

  .merch-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 2px; }

  .product-card { background: var(--charcoal); position: relative; overflow: hidden; transition: transform 0.3s ease; }
  .product-card:hover { transform: translateY(-4px); }

  /* Flip container */
  .product-art { width: 100%; aspect-ratio: 1; position: relative; }
  .product-art[onclick] { cursor: pointer; }
  .product-art .flip-inner { width: 100%; height: 100%; position: relative; transition: opacity 0.3s ease; }
  .product-art img { width: 100%; height: 100%; object-fit: cover; display: block; position: absolute; top: 0; left: 0; transition: opacity 0.4s ease; }
  .product-art img.back { opacity: 0; }
  .product-art.showing-back img.front { opacity: 0; }
  .product-art.showing-back img.back { opacity: 1; }

  .flip-hint {
    position: absolute;
    bottom: 0.6rem;
    right: 0.6rem;
    background: rgba(13,13,11,0.75);
    border: 1px solid rgba(232,184,75,0.3);
    font-family: 'Special Elite', cursive;
    font-size: 0.55rem;
    letter-spacing: 0.15em;
    color: var(--gold);
    text-transform: uppercase;
    padding: 0.25rem 0.5rem;
    pointer-events: none;
  }

  /* Column layout so every card's CTA lines up, whatever the copy length. */
  .product-card { display: flex; flex-direction: column; }
  .product-info { padding: 1.25rem 1.5rem 1.5rem; border-top: 1px solid rgba(232,184,75,0.1); flex: 1; display: flex; flex-direction: column; }
  .product-price { margin-top: auto; }
  .product-category { font-family: 'Special Elite', cursive; font-size: 0.65rem; letter-spacing: 0.2em; color: var(--gold); text-transform: uppercase; margin-bottom: 0.4rem; }
  .product-name { font-family: 'Playfair Display', serif; font-size: 1.1rem; color: var(--parchment); margin-bottom: 0.5rem; }
  .product-credit { font-family: 'IM Fell English', serif; font-style: italic; font-size: 0.78rem; color: var(--muted); margin-bottom: 1.1rem; line-height: 1.5; }
  .product-credit a { color: var(--amber); text-decoration: none; border-bottom: 1px solid rgba(200,135,42,0.3); transition: color 0.2s; }
  .product-credit a:hover { color: var(--gold); }
  .product-price { font-family: 'Bebas Neue', sans-serif; font-size: 1.3rem; color: var(--gold); letter-spacing: 0.05em; margin-bottom: 1rem; }
  /* No price yet: a spacer keeps the CTA on the same baseline as priced cards. */
  .price-tbd { margin-top: auto; }

  .btn-buy { display: block; width: 100%; padding: 0.75rem 1rem; background: transparent; border: 1px solid var(--gold); color: var(--gold); font-family: 'Special Elite', cursive; font-size: 0.75rem; letter-spacing: 0.2em; text-transform: uppercase; text-align: center; text-decoration: none; cursor: pointer; transition: background 0.2s, color 0.2s; }
  .btn-buy:hover { background: var(--gold); color: var(--ink); }

  /* Coming soon: same footprint as the Buy button, but inert. */
  .btn-soon { display: block; width: 100%; padding: 0.75rem 1rem; border: 1px dashed rgba(138,128,112,0.6); color: var(--muted); font-family: 'Special Elite', cursive; font-size: 0.75rem; letter-spacing: 0.2em; text-transform: uppercase; text-align: center; }

  .merch-footer { text-align: center; padding: 2rem 2rem 4rem; border-top: 1px solid rgba(232,184,75,0.1); margin-top: 2rem; }
  .merch-footer p { font-family: 'IM Fell English', serif; font-style: italic; font-size: 0.85rem; color: var(--muted); margin-bottom: 0.5rem; }
  .merch-footer a { font-family: 'Special Elite', cursive; font-size: 0.7rem; letter-spacing: 0.15em; color: var(--gold); text-decoration: none; }

  @media (max-width: 600px) {
    nav { padding: 1rem 1.25rem; }
    .nav-links { gap: 1rem; }
    .album-section { padding: 2rem 1rem 0.5rem; }
    .album-head { gap: 1rem; margin-bottom: 1.25rem; }
    .album-cover { width: 84px; height: 84px; }
    .merch-grid { gap: 1px; }
    .album-links, .support-links { gap: 0.4rem; margin-bottom: 1.25rem; }
    .album-btn { padding: 0.4rem 0.7rem; font-size: 0.58rem; letter-spacing: 0.12em; }
    .support-block { padding: 2rem 1rem 0.25rem; }
  }
</style>
</head>
<body>

<nav>
  <a href="/" class="nav-logo">
    <span class="mark">SANC</span>
    <span class="sub">Second Adam & the New Creations</span>
  </a>
  <ul class="nav-links">
    <li><a href="/#music">Music</a></li>
    <li><a href="/blog">Blog</a></li>
    <li><a href="/#connect">Connect</a></li>
    <li><a href="/merch" class="active">Merch</a></li>
  </ul>
</nav>

<header class="merch-header">
  <h1>SANC MERCH</h1>
  <p class="sub">Second Adam & the New Creations</p>
</header>

${sections.join('\n\n')}

${supportBlock}

<div class="merch-footer">
  <p>Apparel fulfilled through Printful print-on-demand.</p>
  <a href="https://etsy.com/shop/SANCMERCH" target="_blank" rel="noopener">Visit the full shop at SANCMERCH ↗</a>
</div>

</body>
</html>
`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
console.log('[merch] wrote ' + path.relative(ROOT, OUT) + ' -- ' +
  sections.length + ' album section(s), ' + shownCount + ' product(s) shown (' +
  liveCount + ' live, ' + soonCount + ' coming soon, ' +
  (products.length - liveCount - soonCount) + ' retired/hidden)');
