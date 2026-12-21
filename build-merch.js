// Generates merch/index.html from merch.json, and stamps the three generated
// blocks on the home page (index.html): the merch strip, the Watch embed and
// the free-song call to action.
//
// Build-time Node code, like .eleventy.js -- this never reaches the browser,
// so the site's client-side rules (no template literals, ASCII-only) do not
// apply here. Eleventy's input dir is blog-src, so the merch page is not part
// of that pipeline; this script owns it instead.
//
// Adding, repricing, retiring or reviving a product is a merch.json edit only.
// The home page's merch strip reads the same records, so a price can never
// drift between the two pages.

const fs = require('fs');
const path = require('path');
const { imageSize } = require('./lib/image-size.js');
const STREAM_SERVICES = require('./lib/stream-services.js');
const { tipLink } = require('./lib/tip.js');
const { tipJar } = require('./lib/tipjar.js');
const { build: tipJarScene } = require('./lib/tipjar-scenes.js');

const ROOT = __dirname;
const DATA = path.join(ROOT, 'merch.json');
const SITE = path.join(ROOT, 'site.json');
const OUT = path.join(ROOT, 'merch', 'index.html');
const HOME = path.join(ROOT, 'index.html');
const MUSIC = path.join(ROOT, 'music.json');

const SITE_URL = 'https://secondadamnewcreations.com';
const BRAND = 'Second Adam & the New Creations';

// The merch page's share card is a product, not the band photo: what unfurls
// should be what the page sells. Measured, never hard-coded.
const OG_IMAGE = '/site-img/merch/great-peace/halftone-tee-front-printful.webp';

// The home page's merch strip, in order. Ids, not types: these are a chosen
// four, not a query, and a silent substitution would be worse than a failure.
const FEATURED = ['gp-halftone-tee', 'pp-lantern-tee', 'ate-xerox-tee', 'sanc-dad-hat'];

const VISIBLE = ['live', 'coming-soon'];
const STATUSES = ['live', 'coming-soon', 'retired'];

// Product types, in filter-menu order. Every product carries exactly one.
// The menu is built from the types that actually have a visible product, so a
// filter can never land on an empty page.
const TYPES = [
  { id: 'tees', label: 'Tees' },
  { id: 'hats', label: 'Hats' },
  { id: 'stickers', label: 'Stickers' },
  { id: 'totes', label: 'Totes' },
  { id: 'posters', label: 'Posters' },
  // A disc sitting among print-on-demand apparel has to say so out loud, so
  // this type also stamps a badge on the card: the name alone can truncate.
  { id: 'music', label: 'CDs', badge: 'Physical CD' }
];
const TYPE_IDS = TYPES.map(function (t) { return t.id; });
const TYPE_BY_ID = {};
TYPES.forEach(function (t) { TYPE_BY_ID[t.id] = t; });

// --- load + validate -----------------------------------------------------
const data = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const site = JSON.parse(fs.readFileSync(SITE, 'utf8'));

// Album ids that build-music.js gives a page at /music/<id>/. An album
// without one simply gets no link: the header never points at a 404.
const musicPages = new Set(
  (JSON.parse(fs.readFileSync(MUSIC, 'utf8')).albums || []).map(function (a) { return a.id; })
);

const albums = (data.albums || []).slice().sort(byOrder);
const products = (data.products || []).slice().sort(byOrder);
const albumIds = new Set(albums.map(function (a) { return a.id; }));
const seen = new Set();
const problems = [];

// Every link an album can carry, in render order. The service list is shared
// with build-music.js (see lib/stream-services.js) so the merch page and the
// album pages can never disagree about it.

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

// The smart link is now the big button laid over the cover art, so it drops
// out of the compact pill row underneath the header.
function albumPills(a) {
  return albumLinks(a).filter(function (l) { return l.key !== 'smartUrl'; });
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
  if (TYPE_IDS.indexOf(p.type) === -1) problems.push(p.id + ': bad type "' + p.type + '"');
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
  // The Stream / Buy button rides the cover art, so dropping the cover would
  // silently drop the button too. Say so rather than losing the link.
  if (!a.cover && a.smartUrl) {
    problems.push('album ' + a.id + ': smartUrl needs a cover to sit on');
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

// Measures an image this build is about to write an <img> for, so width and
// height describe the actual file. A file it cannot measure is a build
// failure, not a guessed number.
function sizeOf(src, who) {
  try {
    return imageSize(path.join(ROOT, String(src).replace(/^\//, '')));
  } catch (err) {
    console.error('[merch] cannot measure ' + src + ' (' + who + '): ' + err.message);
    process.exit(1);
  }
}

function dims(src, who) {
  const s = sizeOf(src, who);
  return ' width="' + s.width + '" height="' + s.height + '"';
}

function abs(url) {
  return /^https?:/.test(url) ? url : SITE_URL + url;
}

// A product description is repo-owned copy that may carry inline HTML and
// entities. Structured data needs it as plain text instead.
const ENTITIES = {
  '&amp;': '&', '&middot;': '\u00b7', '&mdash;': '\u2014', '&ndash;': '\u2013',
  '&rarr;': '\u2192', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'",
  '&nbsp;': ' '
};
function plain(s) {
  return String(s || '').replace(/<[^>]*>/g, '')
    .replace(/&[a-z#0-9]+;/gi, function (e) { return ENTITIES[e] || e; })
    .replace(/\s+/g, ' ').trim();
}

// JSON-LD is emitted as JSON; the only escaping it needs is the one that stops
// a "</script>" inside a string from closing the block early.
function ld(obj) {
  return JSON.stringify(obj, null, 2).replace(/</g, '\\u003c');
}

// --- render --------------------------------------------------------------
function productCard(p, album) {
  const flip = p.images.length > 1;
  const lines = [];
  // data-type is what the client-side filter reads.
  lines.push('  <div class="product-card" data-type="' + esc(p.type) + '">');
  lines.push('    <div class="product-art"' +
    (flip ? ' onclick="this.classList.toggle(\'showing-back\')"' : '') + '>');
  lines.push('      <div class="flip-inner">');
  p.images.slice(0, 2).forEach(function (src, i) {
    // The alt text names the release as well as the garment: "Lantern Tee"
    // alone does not tell a screen-reader user which album's art it carries.
    lines.push('        <img class="' + (i === 0 ? 'front' : 'back') + '" src="' + esc(src) +
      '" alt="' + esc(p.name) + (flip ? (i === 0 ? ', front' : ', back') : '') +
      ' &mdash; ' + esc(album.title) + ' merch"' + dims(src, p.id) +
      ' loading="lazy" decoding="async">');
  });
  lines.push('      </div>');
  const badge = (TYPE_BY_ID[p.type] || {}).badge;
  if (badge) lines.push('      <span class="product-badge">' + esc(badge) + '</span>');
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

// The cover art. When the album has a smart link the whole cover is that link,
// with a Stream / Buy button laid over the bottom of the artwork -- always
// visible, since a phone has no hover. No smart link, no button, no link.
function albumCover(album) {
  // No cover means no image, no link and no placeholder box: the header is
  // text only and the heading sits where the other covers start, so the row
  // stays flush left instead of leaving a hole where art used to be.
  if (!album.cover) return '';
  const img = '<img class="album-cover-img" src="' + esc(album.cover) + '" alt="' +
    esc(album.title) + (album.year ? ' (' + album.year + ')' : '') +
    ' album cover art"' + dims(album.cover, 'album ' + album.id) +
    ' loading="lazy" decoding="async">';
  if (!album.smartUrl) {
    return ['    <div class="album-cover">', '      ' + img, '    </div>'].join('\n');
  }
  return [
    '    <a class="album-cover" href="' + esc(album.smartUrl) + '" target="_blank" rel="noopener"',
    '       aria-label="' + esc(album.title) + ' &mdash; stream or buy">',
    '      ' + img,
    '      <span class="cover-cta"><span class="cover-cta-btn">Stream / Buy</span></span>',
    '    </a>'
  ].join('\n');
}

function albumSection(album, items) {
  const head = [
    '<section class="album-section" id="album-' + esc(album.id) +
      '" data-album="' + esc(album.id) + '">',
    '  <header class="album-head' + (album.cover ? '' : ' bare') + '">',
    albumCover(album),
    '    <div class="album-meta">',
    '      <h2>' + esc(album.title) + '</h2>',
    (album.year ? '      <p class="album-year">' + album.year + '</p>' : ''),
    // The album page is where the track list, the credits and the record
    // itself live; the merch page only ever shows what you can buy.
    (musicPages.has(album.id)
      ? '      <a class="album-page-link" href="/music/' + esc(album.id) + '/">' +
        esc(album.title) + ' &mdash; tracks &amp; credits &rarr;</a>'
      : ''),
    '    </div>',
    '  </header>',
    linkRow(albumPills(album), 'album-links', 'Listen'),
    '  <div class="merch-grid">'
  ].filter(Boolean);
  const body = items.map(function (p) { return productCard(p, album); });
  return head.concat(body, ['  </div>', '</section>']).join('\n');
}

const sections = [];
const shownAlbums = [];
const shownTypes = {};
let shownCount = 0;
albums.forEach(function (a) {
  const items = products.filter(function (p) {
    return p.album === a.id && VISIBLE.indexOf(p.status) !== -1;
  });
  if (!items.length) return;              // empty album sections never render
  shownCount += items.length;
  shownAlbums.push(a);
  items.forEach(function (p) { shownTypes[p.type] = true; });
  sections.push(albumSection(a, items));
});

// --- filter control ------------------------------------------------------
// Every option is a real link, so a filtered view can be shared and the back
// button works. The whole block ships with [hidden] on it and the script at
// the foot of the page clears that: with JavaScript off there is no control
// and the page shows every product, which is the honest fallback.
function filterOption(key, href, label) {
  return '    <a class="filter-opt" href="' + esc(href) + '" data-filter="' + esc(key) +
    '" data-label="' + esc(label) + '">' + esc(label) + '</a>';
}

const filterBlock = [
  '<div class="merch-filter" id="merch-filter" hidden>',
  '  <button type="button" class="filter-btn" id="filter-btn"',
  '          aria-haspopup="true" aria-expanded="false" aria-controls="filter-panel">',
  '    <span class="filter-bars" aria-hidden="true"><span></span><span></span><span></span></span>',
  '    <span class="filter-btn-label" id="filter-label">All SANC Merch</span>',
  '  </button>',
  '  <div class="filter-panel" id="filter-panel" role="group" aria-label="Filter merch" hidden>',
  filterOption('all', '/merch/', 'All SANC Merch'),
  '    <p class="filter-group-label">By album</p>'
].concat(
  shownAlbums.map(function (a) {
    return filterOption('view:' + a.id, '/merch/?view=' + a.id, a.title);
  }),
  ['    <p class="filter-group-label">By type</p>'],
  TYPES.filter(function (t) { return shownTypes[t.id]; }).map(function (t) {
    return filterOption('type:' + t.id, '/merch/?type=' + t.id, t.label);
  }),
  ['  </div>', '</div>']
).join('\n');

const tip = tipLink(site);
const tipMerchLink = tip
  ? '\n  <a href="' + esc(tip.url) + '" target="_blank" rel="noopener" style="display:block;margin-top:0.8rem;">' + esc(tip.label) + '</a>'
  : '';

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
// Written for a person reading a search result, and true of what the page
// actually lists today: tees, hats, posters, stickers, a tote and one CD.
const DESC = 'Second Adam &amp; the New Creations band merch: tees, hats, posters, ' +
  'stickers, totes and the Able to Enable CD, grouped by album. Printed to order.';
const TITLE = 'Second Adam &amp; the New Creations Merch | Tees &amp; Posters';

// --- structured data -----------------------------------------------------
// One ItemList of the live products, each with the Offer a shopper would see
// on Etsy. A product whose price string is not a plain dollar amount is left
// out rather than guessed at, and so is anything not live.
const offerProducts = products.filter(function (p) {
  return p.status === 'live' && p.etsyUrl && /^\$\d+(\.\d{2})?$/.test(String(p.price || ''));
});
const albumById = {};
albums.forEach(function (a) { albumById[a.id] = a; });

const itemListLd = ld({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  '@id': SITE_URL + '/merch/#products',
  name: 'Second Adam & the New Creations merch',
  url: SITE_URL + '/merch/',
  numberOfItems: offerProducts.length,
  itemListElement: offerProducts.map(function (p, i) {
    const album = albumById[p.album] || {};
    const product = {
      '@type': 'Product',
      name: p.name,
      url: p.etsyUrl,
      image: abs(p.images[0]),
      brand: { '@type': 'Brand', name: BRAND },
      offers: {
        '@type': 'Offer',
        url: p.etsyUrl,
        price: String(p.price).replace(/^\$/, ''),
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/NewCondition',
        seller: { '@type': 'Organization', name: 'SANCMERCH on Etsy' }
      }
    };
    if (p.description) product.description = plain(p.description);
    // The release this piece belongs to, as plain text: schema.org's
    // isRelatedTo only accepts another Product or a Service, so an album
    // cannot go there without putting an invalid range in the markup.
    if (album.title) product.category = album.title;
    return { '@type': 'ListItem', position: i + 1, item: product };
  })
});

const ogSize = sizeOf(OG_IMAGE, 'merch og:image');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${TITLE}</title>
<link rel="icon" href="/site-img/favicon.ico?v=3" sizes="48x48">
<link rel="icon" href="/site-img/favicon.svg?v=3" type="image/svg+xml">
<link rel="apple-touch-icon" sizes="180x180" href="/site-img/apple-touch-icon.png?v=3">
<link rel="manifest" href="/site-img/site.webmanifest">
<meta name="description" content="${DESC}">
<link rel="canonical" href="https://secondadamnewcreations.com/merch/">
<meta property="og:site_name" content="Second Adam &amp; the New Creations">
<meta property="og:type" content="website">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESC}">
<meta property="og:url" content="https://secondadamnewcreations.com/merch/">
<meta property="og:image" content="${SITE_URL + OG_IMAGE}">
<meta property="og:image:width" content="${ogSize.width}">
<meta property="og:image:height" content="${ogSize.height}">
<meta property="og:image:type" content="image/webp">
<meta property="og:image:alt" content="The Great Peace halftone tee &mdash; Second Adam &amp; the New Creations merch">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${TITLE}">
<meta name="twitter:description" content="${DESC}">
<meta name="twitter:image" content="${SITE_URL + OG_IMAGE}">
<meta name="twitter:image:alt" content="The Great Peace halftone tee &mdash; Second Adam &amp; the New Creations merch">
<script type="application/ld+json">
${itemListLd}
</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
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

  /* Anything the filter hides. .product-card is display:flex, which would
     otherwise win over the browser's own [hidden] rule. */
  [hidden] { display: none !important; }

  /* Filter control. Ships hidden and is revealed by the script at the foot of
     the page, so a no-JavaScript visitor just gets the whole catalogue. */
  .merch-filter { position: relative; max-width: 1200px; margin: 0 auto; padding: 1.75rem 2rem 0; }
  .filter-btn {
    display: inline-flex; align-items: center; gap: 0.7rem;
    min-height: 48px; padding: 0.6rem 1.15rem;
    background: transparent; border: 1px solid var(--gold); color: var(--gold);
    font-family: 'Bebas Neue', sans-serif; font-size: 1rem; letter-spacing: 0.16em;
    text-transform: uppercase; cursor: pointer;
    transition: background 0.2s, color 0.2s;
  }
  .filter-btn:hover { background: var(--gold); color: var(--ink); }
  .filter-btn:focus-visible { outline: 2px solid var(--gold); outline-offset: 3px; }
  .filter-bars { display: inline-flex; flex-direction: column; gap: 3px; width: 17px; flex: none; }
  .filter-bars span { display: block; height: 2px; background: currentColor; }
  .filter-bars span:nth-child(2) { width: 72%; }
  .filter-bars span:nth-child(3) { width: 45%; }

  .filter-panel {
    position: absolute; z-index: 90; top: calc(100% + 0.4rem); left: 2rem;
    min-width: 232px; background: var(--charcoal);
    border: 1px solid rgba(232,184,75,0.35); padding: 0.4rem 0;
    box-shadow: 0 18px 44px rgba(0,0,0,0.6);
  }
  .filter-group-label {
    font-family: 'Special Elite', cursive; font-size: 0.55rem; letter-spacing: 0.25em;
    color: var(--muted); text-transform: uppercase; padding: 0.9rem 1.15rem 0.4rem;
  }
  .filter-opt {
    display: flex; align-items: center; min-height: 44px; padding: 0.55rem 1.15rem;
    font-family: 'Bebas Neue', sans-serif; font-size: 0.95rem; letter-spacing: 0.12em;
    text-transform: uppercase; color: var(--parchment); text-decoration: none;
  }
  .filter-opt:hover { background: rgba(232,184,75,0.12); color: var(--gold); }
  .filter-opt[aria-current] { color: var(--gold); background: rgba(232,184,75,0.08); }
  .filter-opt:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; }

  /* One section per release. */
  .album-section { max-width: 1200px; margin: 0 auto; padding: 3rem 2rem 1rem; }
  .album-section + .album-section { border-top: 1px solid rgba(232,184,75,0.1); }
  .album-head { display: flex; align-items: center; gap: 1.5rem; margin-bottom: 1.75rem; }
  /* A cover-less header has nothing setting its height, so it would read as
     a cramped afterthought next to the 200px art rows. */
  .album-head.bare { min-height: 88px; }
  .album-meta .album-page-link {
    display: inline-block; margin-top: 0.6rem;
    font-family: 'Special Elite', cursive; font-size: 0.6rem; letter-spacing: 0.16em;
    text-transform: uppercase; color: var(--gold); text-decoration: none;
    border-bottom: 1px solid rgba(232,184,75,0.35); padding-bottom: 0.15rem;
  }
  .album-meta .album-page-link:hover { color: var(--parchment); }

  /* The cover carries the Stream / Buy call to action now, so it needs room
     for a finger: wider than the old 120px thumbnail. */
  .album-cover {
    position: relative; display: block; width: 200px; flex: none;
    border: 1px solid rgba(232,184,75,0.25); overflow: hidden; text-decoration: none;
  }
  .album-cover:focus-visible { outline: 2px solid var(--gold); outline-offset: 3px; }
  /* height:auto, or the img's height attribute pins the box and aspect-ratio
     never gets a say -- the cover would render as a tall rectangle. */
  .album-cover-img { display: block; width: 100%; height: auto; aspect-ratio: 1; object-fit: cover; }
  .cover-cta {
    position: absolute; left: 0; right: 0; bottom: 0; padding: 1.6rem 0.5rem 0.5rem;
    background: linear-gradient(to top, rgba(13,13,11,0.95) 0%, rgba(13,13,11,0.72) 55%, rgba(13,13,11,0) 100%);
  }
  .cover-cta-btn {
    display: flex; align-items: center; justify-content: center;
    min-height: 44px; padding: 0.5rem 0.4rem;
    background: var(--gold); border: 1px solid var(--gold); color: var(--ink);
    font-family: 'Bebas Neue', sans-serif; font-size: 0.95rem; letter-spacing: 0.12em;
    text-transform: uppercase; text-align: center; line-height: 1;
    transition: background 0.2s, border-color 0.2s;
  }
  .album-cover:hover .cover-cta-btn { background: #f5d060; border-color: #f5d060; }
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

  /* Says what the thing is, right on the artwork. */
  .product-badge {
    position: absolute;
    top: 0.6rem;
    left: 0.6rem;
    background: var(--gold);
    color: var(--ink);
    font-family: 'Special Elite', cursive;
    font-size: 0.55rem;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    padding: 0.3rem 0.55rem;
    pointer-events: none;
  }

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
    .album-cover { width: 136px; }
    .cover-cta { padding: 1.2rem 0.35rem 0.35rem; }
    .cover-cta-btn { font-size: 0.8rem; letter-spacing: 0.08em; padding: 0.5rem 0.2rem; }
    .merch-filter { padding: 1.25rem 1rem 0; }
    .filter-panel { left: 1rem; right: 1rem; min-width: 0; }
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

${filterBlock}

${sections.join('\n\n')}

${supportBlock}

<div class="merch-footer">
  <p>Apparel fulfilled through Printful print-on-demand.</p>
  <a href="https://etsy.com/shop/SANCMERCH" target="_blank" rel="noopener">Visit the full shop at SANCMERCH ↗</a>${tipMerchLink}
</div>

<script>
(function () {
  var root = document.getElementById('merch-filter');
  if (!root) return;
  var btn = document.getElementById('filter-btn');
  var panel = document.getElementById('filter-panel');
  var label = document.getElementById('filter-label');
  var opts = panel.querySelectorAll('a[data-filter]');
  var sections = document.querySelectorAll('.album-section');
  var i;

  // Up to here the markup is the unfiltered catalogue; the control only
  // appears once we know the filtering can actually run.
  root.hidden = false;

  function fromUrl() {
    var q = window.location.search;
    var m = /[?&]view=([^&#]*)/.exec(q);
    if (m) return 'view:' + decodeURIComponent(m[1]);
    m = /[?&]type=([^&#]*)/.exec(q);
    if (m) return 'type:' + decodeURIComponent(m[1]);
    return 'all';
  }

  function optionFor(key) {
    for (var k = 0; k < opts.length; k++) {
      if (opts[k].getAttribute('data-filter') === key) return opts[k];
    }
    return null;
  }

  function apply(key) {
    var opt = optionFor(key);
    if (!opt) opt = optionFor('all');          // unknown query -> show it all
    var parts = opt.getAttribute('data-filter').split(':');
    var kind = parts[0];
    var value = parts[1] || '';
    for (var a = 0; a < sections.length; a++) {
      var sec = sections[a];
      var cards = sec.querySelectorAll('.product-card');
      var n = 0;
      for (var b = 0; b < cards.length; b++) {
        var ok = kind === 'all' ||
          (kind === 'view' && sec.getAttribute('data-album') === value) ||
          (kind === 'type' && cards[b].getAttribute('data-type') === value);
        cards[b].hidden = !ok;
        if (ok) n++;
      }
      sec.hidden = n === 0;                    // album header goes with it
    }
    for (var c = 0; c < opts.length; c++) {
      if (opts[c] === opt) opts[c].setAttribute('aria-current', 'true');
      else opts[c].removeAttribute('aria-current');
    }
    label.textContent = opt.getAttribute('data-label');
  }

  function setOpen(open) {
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    setOpen(panel.hidden);
  });

  for (i = 0; i < opts.length; i++) {
    opts[i].addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;   // new tab
      e.preventDefault();
      if (window.history && window.history.pushState) {
        window.history.pushState(null, '', this.getAttribute('href'));
      }
      apply(this.getAttribute('data-filter'));
      setOpen(false);
      btn.focus();
    });
  }

  document.addEventListener('click', function (e) {
    if (!panel.hidden && !root.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !panel.hidden) { setOpen(false); btn.focus(); }
  });
  window.addEventListener('popstate', function () { apply(fromUrl()); });

  apply(fromUrl());
})();
</script>

<script src="/site-js/admin-menu.js" defer></script>
<script src="/site-js/player.js" defer></script>
</body>
</html>
`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
console.log('[merch] wrote ' + path.relative(ROOT, OUT) + ' -- ' +
  sections.length + ' album section(s), ' + shownCount + ' product(s) shown (' +
  liveCount + ' live, ' + soonCount + ' coming soon, ' +
  (products.length - liveCount - soonCount) + ' retired/hidden)');

// --- home page -----------------------------------------------------------
// index.html is a hand-written static file. Three of its blocks are generated,
// each fenced by a marker pair, and this pass rewrites what is between them
// and nothing else. A block whose data is missing renders as an HTML comment
// saying so, which is how the free-song call to action stays off the page
// until someone pastes the URL in.

function homeBlock(name, body) {
  return '<!-- ' + name + ':START generated by build-merch.js, do not edit -->\n' +
    body + '\n<!-- ' + name + ':END -->';
}

function merchStrip() {
  const byId = {};
  products.forEach(function (p) { byId[p.id] = p; });
  const picks = [];
  FEATURED.forEach(function (id) {
    const p = byId[id];
    if (!p) { problems.push('home strip: no product "' + id + '"'); return; }
    if (VISIBLE.indexOf(p.status) === -1) {
      problems.push('home strip: "' + id + '" is ' + p.status); return;
    }
    picks.push(p);
  });
  const out = ['<div class="strip-grid">'];
  picks.forEach(function (p) {
    const live = p.status === 'live' && p.etsyUrl;
    const tag = live ? 'a' : 'div';
    const href = live ? ' href="' + esc(p.etsyUrl) + '" target="_blank" rel="noopener"' : '';
    out.push('  <' + tag + ' class="strip-card"' + href + '>');
    out.push('    <img src="' + esc(p.images[0]) + '" alt="' + esc(p.name) +
      ' &mdash; ' + esc((albumById[p.album] || {}).title || BRAND) + ' merch"' +
      dims(p.images[0], p.id) + ' loading="lazy" decoding="async">');
    out.push('    <p class="strip-name">' + esc(p.name) + '</p>');
    out.push('    <p class="strip-price">' + esc(p.price || 'Coming soon') + '</p>');
    out.push('  </' + tag + '>');
  });
  out.push('</div>');
  return out.join('\n');
}

function watchBlock(site) {
  const v = (site.video || {});
  const id = String(v.youtubeId || '').trim();
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return '<!-- no video.youtubeId in site.json -->';
  // youtube-nocookie, lazy, and titled -- the iframe is the only third-party
  // request the home page makes, and it is not made until the frame is near.
  return [
    '<div class="watch-frame">',
    '  <iframe src="https://www.youtube-nocookie.com/embed/' + esc(id) + '"',
    '    title="' + esc(v.title || 'Second Adam & the New Creations on YouTube') + '"',
    '    loading="lazy" referrerpolicy="strict-origin-when-cross-origin"',
    '    allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"',
    '    allowfullscreen></iframe>',
    '</div>'
  ].join('\n');
}

function freeSongBlock(site) {
  const f = (site.freeSong || {});
  const url = String(f.url || '').trim();
  if (!url) return '<!-- freeSong.url is empty in site.json -- section omitted -->';
  const note = String(f.note || '').trim();
  return [
    '<section id="free-song">',
    '  <div class="free-song-inner">',
    '    <span class="section-label">Get a free song</span>',
    note ? '    <p class="free-song-note">' + esc(note) + '</p>' : '',
    '    <a class="cta-btn cta-gold" href="' + esc(url) + '" target="_blank" rel="noopener">Get a free song</a>',
    '  </div>',
    '</section>'
  ].filter(Boolean).join('\n');
}

function tipBlock(site) {
  const t = tipLink(site);
  if (!t) return '<!-- tip.url is empty in site.json -- tip link omitted -->';
  return '<p><a href="' + esc(t.url) + '" target="_blank" rel="noopener" style="color:var(--gold);text-decoration:none;">' + esc(t.label) + '</a></p>';
}

function tipJarBlock(site) {
  const j = tipJar(site, ROOT);
  if (!j) return '<!-- tip jar omitted: needs tip.url and at least one tipJar session in site.json -->';
  const logo = '/site-img/sanc-mark-on-light.svg';
  // artists[0] is SANC (the host, shown and played first); guests follow in the order written in site.json
  const artists = [{ id: 'sanc', name: 'Second Adam & the New Creations', line: j.line, button: j.button, tipUrl: j.tip.url, sessions: j.sessions,
    scene: tipJarScene(j.scene, { logo: logo, look: j.performer, palette: j.palette }) }].concat(j.guests.map(function (g) {
    return { id: g.collectiveId, name: g.name, line: g.line, button: g.button, tipUrl: g.tipUrl, links: g.links || [], sessions: g.sessions,
      scene: tipJarScene(g.scene, { logo: g.logo, look: g.performer, palette: g.palette, bannerName: g.name }) };
  }));
  const multi = artists.length > 1;
  // Spotify playlist tabs on the small player (site.json miniPlayer): SANC Releases, BIR Open Mic, The BIR Playlist
  const mp = site.miniPlayer || {};
  const plTabs = [['sancPlaylist', 'sanc', 'SANC Releases'], ['birPlaylist', 'bir', 'The BIR Playlist']].filter(function (d) {
    const v = mp[d[0]];
    if (!v) return false;
    if (!/^[A-Za-z0-9]{22}$/.test(String(v))) { problems.push('site.json miniPlayer.' + d[0] + ' must be the 22-character id from a Spotify playlist link'); return false; }
    return true;
  });
  const tabsHtml = plTabs.length
    ? '<div class="tj-tabs" role="tablist" aria-label="What to play">' +
      plTabs.filter(function (d) { return d[1] === 'sanc'; }).map(function (d) { return '<button type="button" role="tab" class="tj-tabbtn" data-t="sanc" data-id="' + esc(mp.sancPlaylist) + '" aria-selected="false">' + d[2] + '</button>'; }).join('') +
      '<button type="button" role="tab" class="tj-tabbtn" data-t="mic" aria-selected="true">BIR Open Mic</button>' +
      plTabs.filter(function (d) { return d[1] === 'bir'; }).map(function (d) { return '<button type="button" role="tab" class="tj-tabbtn" data-t="bir" data-id="' + esc(mp.birPlaylist) + '" aria-selected="false">' + d[2] + '</button>'; }).join('') +
      '</div>'
    : '';
  const first = artists[0].sessions[0];
  const svg = artists[0].scene.svg, css = artists[0].scene.css;
  const items = artists[0].sessions.map(function (s, i) {
    return '      <li><button type="button" class="tip-jar-item' + (i === 0 ? ' is-current' : '') +
      '" data-src="' + esc(s.src) + '" data-title="' + esc(s.title) + '"><span class="tip-jar-item-title">' +
      esc(s.title) + '</span></button></li>';
  }).join('\n');
  // data for the switcher: every artist's line, tip link and sessions; each scene sits in an inert <template>
  const data = JSON.stringify(artists.map(function (a, k) {
    return { id: a.id, name: a.name, line: a.line, button: a.button, tip: a.tipUrl, links: a.links || [], tpl: 'tj-scene-' + k,
      updated: a.sessions.newest.pretty,
      sessions: a.sessions.map(function (s) { return { src: s.src, title: s.title, pretty: s.pretty }; }) };
  })).replace(/</g, '\\u003c');
  const templates = multi ? artists.map(function (a, k) {
    return '  <template id="tj-scene-' + k + '"><style>' + a.scene.css + '</style>' + a.scene.svg + '</template>';
  }).join('\n') : '';
  // The artist on stage sits on top; the others wait below under a plain notice. Every page load starts with SANC:
  // nothing is stored, so a visitor's pick never changes what the next visitor sees.
  const onstage = multi ? '    <p class="tip-jar-onstage">Now on stage: <strong class="tip-jar-onstage-name" tabindex="-1">' + esc(artists[0].name) + '</strong></p>' : '';
  const switcher = multi ? '    <div class="tip-jar-artists" role="group" aria-label="Other artists on the BIR Open Mic">' +
    '<p class="tip-jar-pick">Want to hear someone else? <strong>Choose another Biblical indie rock artist</strong> who has signed up for the BIR Open Mic:</p>' +
    '<div class="tip-jar-others">' + artists.slice(1).map(function (a, k) {
      return '<button type="button" class="tip-jar-artist" data-k="' + (k + 1) + '">' + esc(a.name) + '</button>';
    }).join('') + '</div></div>' : '';
  // the first sentence of the line is the hook: set in gold on its own line
  const lineHtml = function (t) {
    const m = /^(.+?[.!?])\s+([\s\S]*)$/.exec(String(t));
    return m ? '<span class="tip-jar-hook">' + esc(m[1]) + '</span> ' + esc(m[2]) : esc(t);
  };
  const script = "(function(){var r=document.getElementById('tip-jar');if(!r)return;" +
    "var a=r.querySelector('audio'),c=r.querySelector('.tip-jar-case'),t=r.querySelector('.tip-jar-now-title'),d=r.querySelector('.tip-jar-date'),stt=r.querySelector('.tip-jar-set-title'),ul=r.querySelector('.tip-jar-list'),sty=r.querySelector('#tip-jar-scene-css'),n=0,cur=0,busy=false,i,b=r.querySelectorAll('.tip-jar-item'),D=null,sb=r.querySelector('.tip-jar-shuffle'),ctl=r.querySelector('.tip-jar-controls'),bk=r.querySelector('.tip-jar-back'),nx=r.querySelector('.tip-jar-next'),hist=[],dk=false,sh=false,bag=[],adv=null,aft=null,ap=false,em='repeat';" +
    "function label(){c.setAttribute('aria-label',(a.paused?'Play':'Pause')+' acoustic session: '+t.textContent);}" +
    "function fit(){var z=22;stt.style.fontSize='';while(stt.scrollWidth>stt.clientWidth&&z>11){z-=1;stt.style.fontSize=z+'px';}}fit();if(window.addEventListener){window.addEventListener('resize',fit);}if(document.fonts&&document.fonts.ready){document.fonts.ready.then(fit);}" +
    "function mark(k){for(i=0;i<b.length;i++){b[i].className=i===k?'tip-jar-item is-current':'tip-jar-item';}if(b[k]&&ul.scrollHeight>ul.clientHeight){ul.scrollTop=b[k].offsetTop-(ul.clientHeight-b[k].offsetHeight)/2;}}" +
    "function refill(x){var q;bag=[];for(q=0;q<b.length;q++){if(q!==x){bag.push(q);}}}" +
    "function nextRand(){if(!bag.length){refill(n);}return bag.splice(Math.floor(Math.random()*bag.length),1)[0];}" +
    "var T={};function priv(s){return s.indexOf('private:')===0;}function fresh(s){return !priv(s)||!!(T[s]&&T[s].exp>Date.now()+5400000);}" +
    "function want(){return b[n]?b[n].getAttribute('data-src'):'';}" +
    "function aim(){var s=want(),u=priv(s)?(T[s]?T[s].url:''):s;if(u&&a.getAttribute('src')!==u){a.src=u;}else if(!u&&a.getAttribute('src')){a.removeAttribute('src');a.load();}}" +
    "function tokens(list,cb){var need=[],q,k;for(q=0;q<list.length;q++){if(priv(list[q])&&!fresh(list[q])){need.push(list[q].slice(8));}}if(!need.length||!window.fetch){cb();return;}" +
    "fetch('/api/audio-token?ids='+need.join(','),{credentials:'same-origin'}).then(function(r){return r.json();}).then(function(j){for(k in (j.tokens||{})){T['private:'+k]=j.tokens[k];}cb();}).catch(function(){cb();});}" +
    "function allSrc(){var o=[],q;for(q=0;q<b.length;q++){o.push(b[q].getAttribute('data-src'));}return o;}" +
    "function raw(){var p=a.play();if(p&&p.catch){p.catch(function(){});}}" +
    "function play(){var s=want();if(!fresh(s)){tokens([s],function(){aim();if(!priv(s)||T[s]){raw();}});return;}aim();raw();}" +
    "var rt=0;a.addEventListener('error',function(){var s=want(),pos=a.currentTime,now=Date.now();if(!priv(s)||now-rt<10000){return;}rt=now;delete T[s];tokens([s],function(){if(T[s]){aim();try{a.currentTime=pos;}catch(e){}raw();}});});" +
    "function pick(k,go){n=k;bag=bag.filter(function(x){return x!==k;});t.textContent=b[k].getAttribute('data-title');mark(k);label();mini();aim();if(go){play();}}" +
    "function jump(k){if(k!==n){hist.push(n);if(hist.length>50){hist.shift();}}pick(k,true);}" +
    "function skipNext(){if(adv&&adv()){return;}jump(sh&&b.length>1?nextRand():(n+1)%b.length);}" +
    "function skipBack(){if(a.currentTime>3){try{a.currentTime=0;}catch(e){}return;}if(hist.length){pick(hist.pop(),true);}else{pick((n-1+b.length)%b.length,true);}}" +
    "if(nx){nx.addEventListener('click',skipNext);}if(bk){bk.addEventListener('click',skipBack);}" +
    "function wire(){b=r.querySelectorAll('.tip-jar-item');for(i=0;i<b.length;i++){(function(k){b[k].addEventListener('click',function(){jump(k);});})(i);}}" +
    "c.addEventListener('click',function(){if(a.paused){play();}else{a.pause();}});wire();refill(0);tokens(allSrc(),aim);" +
    "if(sb){sb.addEventListener('click',function(){sh=!sh;sb.setAttribute('aria-pressed',sh?'true':'false');sb.textContent=sh?'Shuffle: on':'Shuffle: off';refill(n);});}" +
    "a.addEventListener('play',function(){r.classList.add('playing');r.classList.add('played');c.setAttribute('aria-pressed','true');label();});" +
    "a.addEventListener('pause',function(){r.classList.remove('playing');c.setAttribute('aria-pressed','false');label();});" +
    "a.addEventListener('ended',skipNext);" +
    "var lb=ul.parentNode,th=lb.querySelector('.tip-jar-thumb'),tr=lb.querySelector('.tip-jar-track');" +
    "function thumb(){var H=ul.scrollHeight,V=ul.clientHeight,p,u=lb.querySelector('.tip-jar-up'),dn=lb.querySelector('.tip-jar-down');if(!th||H<=V){return;}p=Math.max(22,V/H*100);th.style.height=p+'%';th.style.top=(H-V>0?ul.scrollTop/(H-V)*(100-p):0)+'%';u.className=ul.scrollTop<=1?'tip-jar-up off':'tip-jar-up';dn.className=ul.scrollTop+V>=H-1?'tip-jar-down off':'tip-jar-down';}" +
    "function more(n){lb.className=n>2?'tip-jar-listbox more':'tip-jar-listbox';ul.scrollTop=0;thumb();}" +
    "ul.addEventListener('scroll',thumb);" +
    "if(window.addEventListener){window.addEventListener('load',thumb);window.addEventListener('resize',thumb);}thumb();" +
    "var sk=false,skT=0;function skgo(){skT=0;var sv=c.querySelector('svg');if(sk||a.paused||!sv||!c.querySelector('.tj-skater')){return;}sk=true;sv.setAttribute('class','tj-skating');setTimeout(function(){sv.removeAttribute('class');},6500);}" +
    "a.addEventListener('play',function(){if(!sk&&!skT&&c.querySelector('.tj-skater')&&!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)){skT=setTimeout(skgo,5000+Math.random()*15000);}});" +
    "a.addEventListener('pause',function(){if(skT){clearTimeout(skT);skT=0;}});" +
    "var m=r.querySelector('.tip-jar-mini'),mt=m.querySelector('.tip-jar-mini-title'),away=false;" +
    "var tk=m.querySelector('.tj-track'),srt=m.querySelector('.tj-sr'),pb=m.querySelector('.tj-play'),last='';" +
    "function mini(){if(!m){return;}var who=m.getAttribute('data-artist')||'',tx=(a.paused?'Up next: ':'Now playing: ')+who+' - '+t.textContent;m.hidden=!away;pb.textContent=a.paused?'Play':'Pause';if(tx!==last){last=tx;tk.innerHTML='<span>'+esc(tx)+'</span><span aria-hidden=\"true\">'+esc(tx)+'</span>';tk.style.setProperty('--d',Math.max(10,tx.length*0.3)+'s');srt.textContent=tx;}}" +
    "var seen={};function aid(){return D&&D[cur]?D[cur].id:'sanc';}function ev(t){if(/(^|; )sanc_in=1/.test(document.cookie)||!window.JSON){return;}var q=JSON.stringify({t:t,host:window.TJ_HOST||'sanc',artist:aid()});try{if(navigator.sendBeacon&&window.Blob){navigator.sendBeacon('/api/traffic-event',new Blob([q],{type:'application/json'}));}else if(window.fetch){fetch('/api/traffic-event',{method:'POST',headers:{'Content-Type':'application/json'},body:q,keepalive:true});}}catch(e){}}" +
    "a.addEventListener('play',function(){var q=aid();if(!seen[q]){seen[q]=1;ev('play');}});var tt=r.querySelector('.tip-jar-tip');if(tt){tt.addEventListener('click',function(){ev('tip');});}" +
    "a.addEventListener('play',mini);a.addEventListener('pause',mini);a.addEventListener('loadstart',mini);" +
    "pb.addEventListener('click',function(){if(a.paused){play();}else{a.pause();}});m.querySelector('.tj-back').addEventListener('click',skipBack);m.querySelector('.tj-next').addEventListener('click',skipNext);" +
    "var DK='sanc-dock';function sset(v){try{if(v){window.localStorage.setItem(DK,v);}else{window.localStorage.removeItem(DK);}}catch(e){}}" +
    "function dmin(){if(!/ min$/.test(m.className)){m.className=m.className+' min';}sset('min');}function dopen(){m.className=m.className.replace(/ min$/,'');sset('');}" +
    "try{if(window.localStorage.getItem(DK)==='min'){dmin();}}catch(e){}" +
    "m.querySelector('.tj-hide').addEventListener('click',dmin);m.querySelector('.tj-tab').addEventListener('click',dopen);" +
    "c.addEventListener('click',function(){dmin();if(curTab!=='mic'){tabTo('mic');}});" +
    "var tabs=m.querySelectorAll('.tj-tabbtn'),pl=m.querySelector('.tj-pl'),bd=m.querySelector('.tj-body'),curTab='mic';" +
    "function tabTo(k,id){var q;curTab=k;for(q=0;q<tabs.length;q++){tabs[q].setAttribute('aria-selected',tabs[q].getAttribute('data-t')===k?'true':'false');}" +
    "if(k==='mic'){pl.innerHTML='';pl.hidden=true;bd.hidden=false;return;}a.pause();bd.hidden=true;pl.hidden=false;" +
    "pl.innerHTML='<iframe title=\"Spotify playlist\" src=\"https://open.spotify.com/embed/playlist/'+id+'?utm_source=generator&theme=0\" width=\"100%\" height=\"152\" frameborder=\"0\" allowfullscreen allow=\"autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture\" loading=\"lazy\"></iframe>';}" +
    "for(i=0;i<tabs.length;i++){(function(x){x.addEventListener('click',function(){tabTo(x.getAttribute('data-t'),x.getAttribute('data-id'));});})(tabs[i]);}" +
    "a.addEventListener('play',function(){if(curTab!=='mic'){tabTo('mic');}});" +
    "var chg=m.querySelector('.tj-change');if(chg){chg.addEventListener('click',function(){if(D&&D.length>1&&!busy){dk=true;change((cur+1)%D.length);}});}" +
    "if('IntersectionObserver' in window){new IntersectionObserver(function(e){away=!e[0].isIntersecting;mini();},{threshold:0}).observe(r.querySelector('.tip-jar-inner'));}else{away=true;}mini();" +
    "var bgT=0,BG=7200000;function leave(){if(!a.paused){a.pause();}if(curTab!=='mic'){tabTo('mic');}}" +
    "document.addEventListener('visibilitychange',function(){if(document.hidden){if(!bgT){bgT=setTimeout(function(){bgT=0;leave();},BG);}}else if(bgT){clearTimeout(bgT);bgT=0;}});" +
    "window.addEventListener('pagehide',function(e){if(e&&e.persisted){leave();}});" +
    "var dn=document.getElementById('tip-jar-data'),sw=r.querySelectorAll('.tip-jar-artist');if(!dn||!sw.length||!window.JSON){return;}" +
    "D=JSON.parse(dn.textContent);var os=r.querySelector('.tip-jar-onstage-name'),oth=r.querySelector('.tip-jar-others');" +
    "function stage(k){var h='',q;os.textContent=D[k].name;for(q=0;q<D.length;q++){if(q!==k){h+='<button type=\"button\" class=\"tip-jar-artist\" data-k=\"'+q+'\">'+esc(D[q].name)+'</button>';}}oth.innerHTML=h;}" +
    "function ln(x){var m=/^(.+?[.!?])\\s+([\\s\\S]*)$/.exec(String(x));return m?'<span class=\"tip-jar-hook\">'+esc(m[1])+'</span> '+esc(m[2]):esc(x);}" +
    "function esc(x){return String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;');}" +
    "function swap(k){var A=D[k],tp=document.getElementById(A.tpl),old=c.querySelector('svg'),h='',f;cur=k;" +
    "f=tp.content.cloneNode(true);sty.textContent=f.querySelector('style').textContent;if(old){c.removeChild(old);}c.insertBefore(f.querySelector('svg'),c.firstChild);" +
    "r.querySelector('.tip-jar-line').innerHTML=ln(A.line);" +
    "for(i=0;i<A.sessions.length;i++){h+='<li><button type=\"button\" class=\"tip-jar-item\" data-src=\"'+esc(A.sessions[i].src)+'\" data-title=\"'+esc(A.sessions[i].title)+'\"><span class=\"tip-jar-item-title\">'+esc(A.sessions[i].title)+'</span></button></li>';}" +
    "ul.innerHTML=h;lb.hidden=A.sessions.length<2;more(A.sessions.length);if(ctl){ctl.hidden=A.sessions.length<2;}hist=[];wire();d.textContent='Set list last updated '+A.updated;stt.textContent=A.name+(/s$/i.test(A.name)?\"'\":\"'s\")+\" set list\";fit();" +
    "var tb=r.querySelector('.tip-jar-tip');tb.href=A.tip;tb.textContent=A.button;" +
    "var lk=r.querySelector('.tip-jar-links'),lh='';if(lk){for(i=0;i<(A.links||[]).length;i++){lh+='<a href=\"'+esc(A.links[i].url)+'\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">'+esc(A.links[i].label)+'</a>';}lk.innerHTML=lh;lk.hidden=!lh;}" +
    "m.setAttribute('data-artist',A.name);stage(k);pick(0,false);refill(0);tokens(allSrc(),aim);}" +
    "r.tjStart=function(k){if(k>0&&k<D.length){swap(k);}};" +
    "function has(){return !!c.querySelector('.tj-person');}" +
    "function fade(ms,done){var v=a.volume,st=ms/20,j=0,h;if(a.paused||!ms){done();return;}h=setInterval(function(){j++;a.volume=Math.max(0,v*(1-j/st));if(j>=st){clearInterval(h);done();}},20);}" +
    "function change(k){if(busy||k===cur){return;}busy=true;var was=!a.paused,calm=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches,walk=!calm&&has();" +
    "sw=r.querySelectorAll('.tip-jar-artist');for(i=0;i<sw.length;i++){sw[i].disabled=true;}" +
    "function fin(){sw=r.querySelectorAll('.tip-jar-artist');for(i=0;i<sw.length;i++){sw[i].disabled=false;}try{os.focus({preventScroll:dk});}catch(e){os.focus();}dk=false;r.classList.remove('tj-in');r.classList.remove('tj-changing');a.volume=1;busy=false;if(aft){var af=aft;aft=null;af();}if(was||ap){ap=false;play();}}" +
    "function enter(){swap(k);if(!calm&&has()){r.classList.remove('tj-changing');r.classList.add('tj-in');setTimeout(fin,1700);}else{fin();}}" +
    "if(walk){r.classList.add('tj-out');fade(700,function(){a.pause();a.volume=1;});setTimeout(function(){r.classList.remove('tj-out');a.pause();enter();},2600);}" +
    "else{r.classList.add('tj-changing');fade(calm?0:380,function(){});setTimeout(function(){a.pause();enter();},calm?0:380);}}" +
"var EK='sanc-end',eb=r.querySelectorAll('.tip-jar-end,.tj-end');em='next';try{var sv=window.localStorage.getItem(EK);if(sv==='next'||sv==='shuffle'||sv==='repeat'){em=sv;}}catch(e){}" +
    "function elabel(){var s=em==='next'?'next artist':em==='shuffle'?'shuffle everyone':'repeat this artist',q;for(q=0;q<eb.length;q++){eb[q].textContent='After a set: '+s;}}elabel();" +
    "function ecycle(){em=em==='next'?'shuffle':em==='shuffle'?'repeat':'next';try{window.localStorage.setItem(EK,em);}catch(e){}elabel();}for(i=0;i<eb.length;i++){eb[i].addEventListener('click',ecycle);}" +
    "adv=function(){var q,s;if(busy){return true;}if(em==='repeat'||D.length<2){return false;}" +
    "if(em==='next'){if(sh?bag.length:n<b.length-1){return false;}ap=true;aft=null;dk=true;change((cur+1)%D.length);return true;}" +
    "q=Math.floor(Math.random()*D.length);if(q===cur){jump(b.length>1?nextRand():n);return true;}s=Math.floor(Math.random()*D[q].sessions.length);ap=true;aft=function(){pick(s,false);};dk=true;change(q);return true;};" +
    "oth.addEventListener('click',function(e){var x=e.target,k=x&&x.getAttribute?x.getAttribute('data-k'):null;if(k!==null){change(+k);}});})();";
  return [
    '<section id="tip-jar" aria-labelledby="tip-jar-title">',
    '  <div class="tip-jar-inner">',
    '    <h2 class="section-title tip-jar-brand" id="tip-jar-title">BIR Open Mic</h2>',
    '    <p class="tip-jar-sub">' + esc(j.heading) + '</p>',
    '    <p class="tip-jar-line">' + lineHtml(j.line) + '</p>',
    '    <button type="button" class="tip-jar-case" aria-pressed="false" aria-label="Play acoustic session: ' + esc(first.title) + '">' + svg + '<span class="tip-jar-play" aria-hidden="true"></span></button>',
    '    <a class="cta-btn cta-gold tip-jar-tip" href="' + esc(j.tip.url) + '" target="_blank" rel="noopener">' + esc(j.button) + '</a>',
    (multi ? '    <p class="tip-jar-links" hidden></p>' : ''),
    onstage,
    '    <div class="tip-jar-set">',
    '      <h3 class="tip-jar-set-title">' + esc(artists[0].name) + (/s$/i.test(artists[0].name) ? "'" : "'s") + " set list</h3>",
    '      <div class="tip-jar-listbox' + (artists[0].sessions.length > 2 ? ' more' : '') + '"' + (artists[0].sessions.length > 1 ? '' : ' hidden') + '><ul class="tip-jar-list">\n' + items + '\n    </ul>' +
      '<div class="tip-jar-bar" aria-hidden="true"><span class="tip-jar-up"></span><div class="tip-jar-track"><i class="tip-jar-thumb"></i></div><span class="tip-jar-down"></span></div></div>',
    '      <p class="tip-jar-now" aria-live="polite">Session: <span class="tip-jar-now-title">' + esc(first.title) + '</span></p>',
    '      <p class="tip-jar-date">Set list last updated ' + esc(artists[0].sessions.newest.pretty) + '</p>',
    '      <div class="tip-jar-controls"' + (artists[0].sessions.length > 1 ? '' : ' hidden') + '><button type="button" class="tip-jar-back" aria-label="Previous song">Back</button><button type="button" class="tip-jar-next" aria-label="Next song">Next</button><button type="button" class="tip-jar-shuffle" aria-pressed="false">Shuffle: off</button></div>',
    (multi ? '      <p class="tip-jar-endrow"><button type="button" class="tip-jar-end">After a set: next artist</button></p>' : ''),
    '      <audio controls preload="none"' + (/^private:/.test(first.src) ? '' : ' src="' + esc(first.src) + '"') + '></audio>',
    '    </div>',
    switcher,
    '  </div>',
    '  <div class="tip-jar-mini" role="region" aria-label="BIR Open Mic player" data-artist="' + esc(artists[0].name) + '" hidden>' +
      tabsHtml + '<div class="tj-body"><div class="tj-top"><div class="tj-ticker"><div class="tj-track" aria-hidden="true"></div><span class="tj-sr"></span></div><button type="button" class="tj-b tj-hide" aria-label="Minimize the player">Hide</button></div>' +
      '<div class="tj-row"><button type="button" class="tj-b tj-back" aria-label="Previous song">Back</button><button type="button" class="tj-b tj-play">Play</button><button type="button" class="tj-b tj-next" aria-label="Next song">Next</button>' +
      (multi ? '<button type="button" class="tj-b tj-change">Change artist</button>' : '') + '</div>' +
      (multi ? '<p class="tj-cap">Switch to another Biblical indie rock artist\'s set list.</p><button type="button" class="tj-end">After a set: next artist</button>' : '') + '</div>' +
      '<div class="tj-pl" hidden></div>' +
      '<button type="button" class="tj-b tj-tab" aria-label="Open the BIR Open Mic player">BIR Open Mic</button></div>',
    '  <style id="tip-jar-scene-css">' + css + '</style>',
    '  <style>#tip-jar .tip-jar-mini{position:fixed;left:50%;bottom:.7rem;transform:translateX(-50%);z-index:50;width:min(26rem,calc(100% - 1rem));padding:.45rem .5rem .5rem;background:#0d0d0b;border:2px solid #e8b84b;border-radius:14px;box-shadow:0 4px 18px rgba(0,0,0,.6);color:#e8e0cc;font-family:"Special Elite",monospace;font-size:.8rem}#tip-jar .tip-jar-mini[hidden]{display:none}#tip-jar .tip-jar-mini.min{width:auto;padding:.3rem}#tip-jar .tip-jar-mini.min .tj-body{display:none}#tip-jar .tj-tab{display:none}#tip-jar .tip-jar-mini.min .tj-tab{display:block}#tip-jar .tj-top{display:flex;align-items:center;gap:.5rem}#tip-jar .tj-ticker{flex:1;min-width:0;overflow:hidden;white-space:nowrap}#tip-jar .tj-track{display:inline-block;white-space:nowrap;animation:tjTick var(--d,14s) linear infinite}#tip-jar .tj-track span{padding-right:3rem}@keyframes tjTick{from{transform:translateX(0)}to{transform:translateX(-50%)}}@media (prefers-reduced-motion:reduce){#tip-jar .tj-track{animation:none}#tip-jar .tj-track span+span{display:none}#tip-jar .tj-ticker{text-overflow:ellipsis}}#tip-jar .tj-tabs{display:flex;gap:.3rem;margin:0 0 .4rem}#tip-jar .tj-tabbtn{flex:1;min-height:34px;padding:.15rem .2rem;background:none;color:#e8e0cc;border:1px solid rgba(232,184,75,.45);font-family:\"Special Elite\",monospace;font-size:.58rem;line-height:1.1;letter-spacing:.05em;text-transform:uppercase;cursor:pointer}#tip-jar .tj-tabbtn[aria-selected=\"true\"]{background:#e8b84b;color:#0d0d0b;border-color:#e8b84b}#tip-jar .tj-pl iframe{display:block;width:100%;height:152px;border:0;border-radius:12px}#tip-jar .tj-pl[hidden]{display:none}#tip-jar .tip-jar-mini.min .tj-tabs,#tip-jar .tip-jar-mini.min .tj-pl{display:none}#tip-jar .tj-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}#tip-jar .tj-row{display:flex;align-items:center;gap:.4rem;margin-top:.4rem}#tip-jar .tj-change{margin-left:auto}#tip-jar .tj-cap{margin:.35rem 0 0;font-size:.62rem;letter-spacing:.04em;opacity:.8}#tip-jar .tj-b{flex:none;cursor:pointer;min-height:36px;padding:0 .7rem;background:none;color:#e8b84b;border:1px solid rgba(232,184,75,.6);font-family:"Special Elite",monospace;font-size:.7rem;letter-spacing:.12em;text-transform:uppercase}#tip-jar .tj-play{min-width:4.2rem;background:#e8b84b;color:#0d0d0b;border-color:#e8b84b;font-family:"Bebas Neue",sans-serif;font-size:1rem}#tip-jar .tj-hide{min-height:30px}#tip-jar .tj-end{display:block;margin:.3rem 0 0;padding:0;background:none;border:0;color:#e8e0cc;font:inherit;font-size:.62rem;letter-spacing:.04em;text-decoration:underline;text-underline-offset:3px;cursor:pointer;opacity:.85}' + (multi ? '#tip-jar .tip-jar-links{display:flex;flex-wrap:wrap;justify-content:center;gap:.4rem 1.1rem;margin:.7rem 0 0;font-family:"Special Elite",monospace;font-size:.78rem;letter-spacing:.06em}#tip-jar .tip-jar-links[hidden]{display:none}#tip-jar .tip-jar-links a{color:#e8b84b}#tip-jar .tip-jar-artists{display:flex;flex-direction:column;align-items:center;gap:.5rem;margin:.2rem 0 .2rem;text-align:center}#tip-jar .tip-jar-onstage{margin:.5rem 0 0;font-family:"Special Elite",monospace;font-size:.75rem;letter-spacing:.12em;text-transform:uppercase}#tip-jar .tip-jar-onstage-name{display:inline-block;margin-left:.4rem;padding:.4rem .9rem;max-width:100%;font-size:.68rem;letter-spacing:.08em;line-height:1.3;color:#0d0d0b;background:#e8b84b;border-radius:999px;outline-offset:3px}#tip-jar .tip-jar-pick{margin:.2rem 0 0;max-width:30rem;font-size:.95rem;line-height:1.35;color:#e8e0cc}#tip-jar .tip-jar-pick strong{color:#e8b84b;font-weight:400}#tip-jar .tip-jar-others{display:flex;flex-wrap:wrap;justify-content:center;gap:.5rem}#tip-jar .tip-jar-artist{cursor:pointer;min-height:44px;max-width:100%;padding:.4rem .9rem;background:none;color:#e8e0cc;border:1px solid rgba(232,224,204,.35);border-radius:999px;font-family:"Special Elite",monospace;font-size:.68rem;letter-spacing:.08em;line-height:1.3;text-transform:uppercase}#tip-jar .tip-jar-artist:disabled{opacity:.6;cursor:default}#tip-jar .tip-jar-case svg{transition:opacity .35s}#tip-jar.tj-changing .tip-jar-case svg{opacity:0}@media (prefers-reduced-motion:reduce){#tip-jar .tip-jar-case svg{transition:none}}' : '') + '</style>',
    multi ? '  <script type="application/json" id="tip-jar-data">' + data + '</script>' : '',
    templates,
    '  <script>' + script + '</script>',
    '</section>'
  ].filter(function (x) { return x !== ''; }).join('\n');
}

let home = fs.readFileSync(HOME, 'utf8');
const BLOCKS = {
  'MERCH-STRIP': merchStrip(),
  'WATCH': watchBlock(site),
  'FREE-SONG': freeSongBlock(site),
  'TIPJAR': tipJarBlock(site),
  'TIP': tipBlock(site)
};
const stamped = [];
Object.keys(BLOCKS).forEach(function (name) {
  const re = new RegExp('<!-- ' + name + ':START[\\s\\S]*?' + name + ':END -->');
  if (!re.test(home)) { problems.push('index.html: no ' + name + ' marker pair'); return; }
  home = home.replace(re, homeBlock(name, BLOCKS[name]));
  stamped.push(name);
});
if (problems.length) {
  console.error('[merch] ' + problems.length + ' problem(s):');
  problems.forEach(function (m) { console.error('  - ' + m); });
  process.exit(1);
}
fs.writeFileSync(HOME, home);

// The Open Mic sessions page (/open-mic/): the same tip jar block as the home page, on a page of its own. The head
// styles, favicons, nav and footer are cut from the home page so the two never drift. Always written, so the nav link
// on the home page is never dead; without a jar it says sessions are coming and carries noindex.
(function () {
  const jar = tipJarBlock(site);
  const live = jar.indexOf('id="tip-jar"') >= 0;
  const headFrom = home.indexOf('<link rel="icon"');
  const headTo = home.indexOf('</style>') + '</style>'.length;
  if (headFrom < 0 || headTo < 10) { console.error('[open-mic] cannot find the home page head'); process.exit(1); }
  const navM = /<nav>[\s\S]*?<\/nav>/.exec(home);
  const footM = /<footer>[\s\S]*?<\/footer>/.exec(home);
  if (!navM || !footM) { console.error('[open-mic] cannot find the home page nav or footer'); process.exit(1); }
  const nav = navM[0].replace(/href="#/g, 'href="/#');
  const title = 'BIR Open Mic | Second Adam & the New Creations';
  const desc = 'BIR Open Mic: live acoustic sessions from Second Adam & the New Creations. Tap the scene to listen.';
  const url = 'https://secondadamnewcreations.com/open-mic/';
  const img = 'https://secondadamnewcreations.com/site-img/og-sanc-cream.jpg';
  const ld = { '@context': 'https://schema.org', '@type': 'WebPage', '@id': url + '#page', url: url, name: 'BIR Open Mic', description: desc };
  const page = [
    '<!DOCTYPE html>', '<html lang="en">', '<head>', '<meta charset="UTF-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
    '<title>' + esc(title) + '</title>',
    '<meta name="description" content="' + esc(desc) + '">',
    live ? '' : '<meta name="robots" content="noindex">',
    '<link rel="canonical" href="' + url + '">',
    '<meta property="og:site_name" content="Second Adam &amp; the New Creations">',
    '<meta property="og:type" content="website">',
    '<meta property="og:title" content="' + esc(title) + '">',
    '<meta property="og:description" content="' + esc(desc) + '">',
    '<meta property="og:url" content="' + url + '">',
    '<meta property="og:image" content="' + img + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + esc(title) + '">',
    '<meta name="twitter:description" content="' + esc(desc) + '">',
    '<meta name="twitter:image" content="' + img + '">',
    '<script type="application/ld+json">', JSON.stringify(ld, null, 2), '</script>',
    home.slice(headFrom, headTo),
    '</head>', '<body>', '', nav, '',
    '<main>',
    '<section style="padding:7rem 2rem 0;text-align:center;background:var(--ink);">',
    '  <span class="section-label">SANC</span>',
    '  <h1 class="section-title" style="margin-bottom:.4rem;">BIR Open Mic</h1>',
    live ? '  <p style="max-width:34rem;margin:0 auto;opacity:.85;">Live acoustic sessions from Second Adam &amp; the New Creations. Tap the scene to listen.</p>'
         : '  <p style="max-width:34rem;margin:0 auto 4rem;opacity:.85;">The first BIR Open Mic sessions are coming soon. Check back.</p>',
    '</section>',
    live ? jar.replace('id="tip-jar-title">BIR Open Mic</h2>', 'id="tip-jar-title">Live acoustic sessions</h2>') : '',
    '</main>', '', footM[0], '',
    '<script>(function(){var y=new Date().getFullYear();var e=document.querySelectorAll(\'.yr\');for(var i=0;i<e.length;i++){e[i].textContent=y;}})();</script>',
    '<script src="/site-js/admin-menu.js" defer></script>',
    '<script src="/site-js/player.js" defer></script>',
    '</body>', '</html>', ''
  ].filter(function (l) { return l !== ''; }).join('\n');
  fs.mkdirSync(path.join(ROOT, 'open-mic'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'open-mic', 'index.html'), page);
  // The same jar block on its own, for site-js/player.js to fetch and park on every other page (build output, gitignored).
  fs.writeFileSync(path.join(ROOT, 'open-mic', 'player.html'), live ? jar : '');
})();

// The embed (/embed/): the same tip jar on a bare page that members of the collective put on their own sites in an
// iframe. ?host=<member id> puts that member first. Only sites listed in collective.json (members[].site) may frame it:
// the page carries them in a <meta name="embed-hosts"> and netlify/edge-functions/embed-frame.js turns that into the
// frame-ancestors rule (and removes the site-wide SAMEORIGIN). Build output, gitignored, noindex, not in the sitemap.
(function () {
  const jar = tipJarBlock(site);
  const hosts = require('./lib/collective.js').members(ROOT).map(function (m) { return m.site; }).filter(Boolean);
  const headFrom = home.indexOf('<link rel="icon"');
  const headTo = home.indexOf('</style>') + '</style>'.length;
  if (headFrom < 0 || headTo < 10) { console.error('[embed] cannot find the home page head'); process.exit(1); }
  const live = jar.indexOf('id="tip-jar"') >= 0;
  const start = "(function(){var r=document.getElementById('tip-jar'),d=document.getElementById('tip-jar-data'),m=/[?&]host=([a-z0-9-]+)/.exec(location.search),D,i;window.TJ_HOST=m?m[1]:'embed';" +
    "if(!r||!d||!m||!r.tjStart||!window.JSON){return;}D=JSON.parse(d.textContent);for(i=1;i<D.length;i++){if(D[i].id===m[1]){r.tjStart(i);return;}}})();";
  const page = [
    '<!DOCTYPE html>', '<html lang="en">', '<head>', '<meta charset="UTF-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
    '<title>BIR Open Mic</title>',
    '<meta name="robots" content="noindex, nofollow">',
    '<meta name="embed-hosts" content="' + esc(hosts.join(' ')) + '">',
    home.slice(headFrom, headTo),
    '<style>body{background:#0d0d0b}#tip-jar{padding:1.2rem 1rem 2rem}#tip-jar .tip-jar-mini{display:none!important}</style>',
    '</head>', '<body>',
    live ? jar : '<p style="padding:2rem;text-align:center">The BIR Open Mic is not open yet.</p>',
    live ? '<script>' + start + '</script>' : '',
    // tell the page that frames us how tall we are, so the site owner's iframe needs no scrollbar (the snippet on /artist/ listens)
    live ? '<script>' + "(function(){var last=0;function send(){var h=Math.ceil(document.body.getBoundingClientRect().height);if(!h||h===last){return;}last=h;try{window.parent.postMessage({type:'bir-open-mic',height:h},'*');}catch(e){}}" +
      "window.addEventListener('load',send);window.addEventListener('resize',send);if(window.ResizeObserver){new ResizeObserver(send).observe(document.body);}else{setInterval(send,1000);}})();" + '</script>' : '',
    '</body>', '</html>', ''
  ].filter(function (l) { return l !== ''; }).join('\n');
  fs.mkdirSync(path.join(ROOT, 'embed'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'embed', 'index.html'), page);
})();

// Previews for the tip jar look page (/portal/tip-jar/): every room with every performer, drawn with a stand-in
// banner colour (#fe00fe) that the page swaps for the chosen one. Build output, gitignored, behind the tools login.
(function () {
  const dir = path.join(ROOT, 'portal', 'tip-jar', 'previews');
  fs.mkdirSync(dir, { recursive: true });
  const { SCENE_IDS, PERFORMERS } = require('./lib/tipjar-scenes.js');
  SCENE_IDS.forEach(function (sc) {
    PERFORMERS.forEach(function (pf) {
      const o = tipJarScene(sc, { look: pf, palette: { paper: '#fe00fe' } });
      fs.writeFileSync(path.join(dir, sc + '-' + pf + '.json'), JSON.stringify({ svg: o.svg, css: o.css }));
    });
  });
})();
console.log('[home]  wrote index.html -- ' + stamped.join(', ') +
  '; free song ' + (site.freeSong && site.freeSong.url ? 'ON' : 'off (url empty)') +
  '; video ' + ((site.video && site.video.youtubeId) || 'none'));
