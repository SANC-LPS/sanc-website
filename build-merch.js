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
<link rel="icon" href="/site-img/favicon.ico?v=2" sizes="48x48">
<link rel="icon" href="/site-img/favicon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" sizes="180x180" href="/site-img/apple-touch-icon.png?v=2">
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
  const coin = function (x, y, c) {
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="12" ry="5" fill="' + c + '" stroke="#0d0d0b" stroke-width="1.5"/>';
  };
  const bodyShapes = function () {
    return '<ellipse cx="0" cy="-20" rx="38" ry="32"/><ellipse cx="0" cy="-68" rx="27" ry="25"/><rect x="-24" y="-62" width="48" height="26"/>';
  };

  // --- animation timing (seconds) -------------------------------------------
  // Three passers-by cross behind the case on a 14 s loop. Each one tosses a coin
  // when it is at x=150; the coin arcs into the case. Negative delays stagger them so
  // the first toss lands about 3 s after the visitor taps play, then ~8 s, then ~11 s.
  const DUR = 14, TOSS_X = 150, X0 = -60, X1 = 660, FLIGHT = 0.7, HOLD = 1.2;
  const T_TOSS = (TOSS_X - X0) / (X1 - X0) * DUR;
  const walkers = [
    { n: 1, first: 3.0, fill: '#8c8777', land: [290, 348] },
    { n: 2, first: 8.0, fill: '#e8e0cc', land: [330, 345] },
    { n: 3, first: 11.0, fill: '#a8771f', land: [370, 349] }
  ];
  walkers.forEach(function (w) { w.delay = ((T_TOSS - w.first) % DUR + DUR) % DUR; });
  const pc = function (t) { return (t / DUR * 100).toFixed(3) + '%'; };
  const coinFrames = function (w) {
    const x0 = TOSS_X + 12, y0 = 298, x1 = w.land[0], y1 = w.land[1];
    const f = ['0%{opacity:0}', pc(T_TOSS - 0.02) + '{opacity:0;transform:translate(' + x0 + 'px,' + y0 + 'px)}'];
    [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(function (u) {
      const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u - 60 * 4 * u * (1 - u);
      f.push(pc(T_TOSS + FLIGHT * u) + '{opacity:1;transform:translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)}');
    });
    f.push(pc(T_TOSS + FLIGHT + HOLD) + '{opacity:1;transform:translate(' + x1 + 'px,' + y1 + 'px)}');
    f.push(pc(T_TOSS + FLIGHT + HOLD + 0.15) + '{opacity:0}', '100%{opacity:0}');
    return '@keyframes tj-c' + w.n + '{' + f.join('') + '}';
  };
  const css = [
    '#tip-jar .tj-walker,#tip-jar .tj-coin{opacity:0}',
    '#tip-jar.played .tj-walker{opacity:1}',
    '@keyframes tj-walk{from{transform:translateX(' + X0 + 'px)}to{transform:translateX(' + X1 + 'px)}}',
    '@keyframes tj-leg{0%,100%{transform:rotate(-22deg)}50%{transform:rotate(22deg)}}',
    '@keyframes tj-strum{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(9deg)}}',
    '@keyframes tj-tap{0%,100%{transform:rotate(0)}50%{transform:rotate(-6deg)}}',
    '@keyframes tj-bob{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}',
    '@keyframes tj-note{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}',
    walkers.map(function (w) {
      return coinFrames(w) +
        '#tip-jar .tj-w' + w.n + '{animation:tj-walk ' + DUR + 's linear -' + w.delay.toFixed(2) + 's infinite}' +
        '#tip-jar .tj-c' + w.n + '{animation:tj-c' + w.n + ' ' + DUR + 's linear -' + w.delay.toFixed(2) + 's infinite}';
    }).join(''),
    '#tip-jar .tj-legA{transform-box:fill-box;transform-origin:50% 0;animation:tj-leg .9s ease-in-out infinite}',
    '#tip-jar .tj-legB{transform-box:fill-box;transform-origin:50% 0;animation:tj-leg .9s ease-in-out -.45s infinite}',
    '#tip-jar .tj-strum{transform-origin:548px 290px;animation:tj-strum .5s ease-in-out infinite}',
    '#tip-jar .tj-tap{transform-origin:498px 318px;animation:tj-tap .7s ease-in-out infinite}',
    '#tip-jar .tj-head{transform-origin:543px 246px;animation:tj-bob 1.4s ease-in-out infinite}',
    '#tip-jar .tj-note{animation:tj-note 2.4s ease-in-out infinite}',
    '#tip-jar .tj-a{animation-play-state:paused}',
    '#tip-jar.playing .tj-a{animation-play-state:running}',
    '@media (prefers-reduced-motion:reduce){#tip-jar .tj-a{animation:none!important}#tip-jar .tj-walker,#tip-jar .tj-coin{display:none}}'
  ].join('\n');

  const walkerSvg = function (w) {
    return '<g transform="translate(0 348)"><g class="tj-walker tj-a tj-w' + w.n + '" fill="' + w.fill + '" stroke="#0d0d0b" stroke-width="1.5">' +
      '<rect class="tj-a tj-legA" x="-6" y="-40" width="5" height="40" rx="2"/><rect class="tj-a tj-legB" x="1" y="-40" width="5" height="40" rx="2"/>' +
      '<rect x="-9" y="-76" width="18" height="40" rx="7"/><circle cx="0" cy="-86" r="8.5"/></g></g>';
  };
  // Busker: seated on a stool at the right, guitar on the lap, neck pointing at the case.
  const busker = [
    '<rect x="528" y="313" width="46" height="9" rx="3" fill="#a8771f" stroke="#0d0d0b" stroke-width="1.5"/>',
    '<path d="M534 322L527 372M568 322L575 372M531 346H571" stroke="#e8e0cc" stroke-width="3" stroke-linecap="round"/>',
    '<rect x="496" y="304" width="46" height="18" rx="7" fill="#6f6b5d" stroke="#0d0d0b" stroke-width="1.5"/>',
    '<g class="tj-a tj-tap"><rect x="489" y="312" width="17" height="54" rx="7" fill="#6f6b5d" stroke="#0d0d0b" stroke-width="1.5"/>',
    '<rect x="480" y="363" width="28" height="10" rx="4" fill="#0d0d0b" stroke="#e8e0cc" stroke-width="1.5"/></g>',
    '<path d="M530 314L534 252Q543 246 553 252L557 314Z" fill="#e8b84b" stroke="#0d0d0b" stroke-width="1.5" stroke-linejoin="round"/>',
    '<g class="tj-a tj-head"><circle cx="543" cy="233" r="11.5" fill="#e8e0cc" stroke="#0d0d0b" stroke-width="1.5"/>',
    '<path d="M531 231A12.5 12.5 0 0 1 555 231Z" fill="#1a1a18" stroke="#e8e0cc" stroke-width="1.5"/></g>',
    '<g transform="translate(534 322) rotate(-65) scale(.5)">',
    '<rect x="-5" y="-190" width="10" height="112" fill="#e8e0cc" stroke="#0d0d0b" stroke-width="2"/>',
    '<rect x="-9" y="-216" width="18" height="28" rx="3" fill="#e8b84b" stroke="#0d0d0b" stroke-width="2"/>',
    '<g fill="#0d0d0b" stroke="#0d0d0b" stroke-width="7" stroke-linejoin="round">' + bodyShapes() + '</g>',
    '<g fill="#e8b84b">' + bodyShapes() + '</g><circle cx="0" cy="-30" r="12" fill="#0d0d0b"/></g>',
    '<path d="M538 258L468 284" stroke="#0d0d0b" stroke-width="11" stroke-linecap="round"/><path d="M538 258L468 284" stroke="#e8b84b" stroke-width="8" stroke-linecap="round"/>',
    '<circle cx="464" cy="285" r="5" fill="#e8e0cc" stroke="#0d0d0b" stroke-width="1.5"/>',
    '<g class="tj-a tj-strum"><path d="M548 258L552 288L528 300" fill="none" stroke="#0d0d0b" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>',
    '<path d="M548 258L552 288L528 300" fill="none" stroke="#e8b84b" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>',
    '<circle cx="526" cy="301" r="5" fill="#e8e0cc" stroke="#0d0d0b" stroke-width="1.5"/></g>'
  ].join('');
  const svg = [
    '<svg viewBox="0 30 600 360" width="600" height="360" focusable="false" aria-hidden="true">',
    '<defs><pattern id="tj-brick" width="80" height="76" patternUnits="userSpaceOnUse">',
    '<path d="M0 0H80M0 38H80M0 0V38M40 38V76" stroke="#1a1a18" stroke-width="2" fill="none"/></pattern></defs>',
    '<rect width="600" height="350" fill="#0d0d0b"/><rect width="600" height="350" fill="url(#tj-brick)"/>',
    '<circle cx="95" cy="110" r="120" fill="#e8b84b" opacity=".10"/><circle cx="95" cy="110" r="60" fill="#e8b84b" opacity=".12"/>',
    '<rect x="90" y="120" width="10" height="230" fill="#1a1a18" stroke="#e8e0cc" stroke-width="2"/>',
    '<rect x="70" y="86" width="50" height="40" rx="6" fill="#f6dc95" stroke="#e8e0cc" stroke-width="2"/>',
    '<path d="M62 86H128L95 62Z" fill="#1a1a18" stroke="#e8e0cc" stroke-width="2"/>',
    '<rect y="350" width="600" height="70" fill="#1a1a18"/><line x1="0" y1="350" x2="600" y2="350" stroke="#e8e0cc" stroke-opacity=".35" stroke-width="2"/>',
    walkers.map(walkerSvg).join(''),
    '<g transform="translate(-20 0)">',
    '<path d="M250 330L450 330L482 372L222 372Z" fill="#a8771f" stroke="#e8e0cc" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M262 338L438 338L460 362L240 362Z" fill="#8a5f14"/>',
    coin(290, 350, '#e8b84b'), coin(330, 346, '#f6dc95'), coin(372, 352, '#e8b84b'), coin(410, 347, '#f6dc95'), coin(350, 358, '#e8b84b'),
    '<g transform="rotate(-2 350 307)"><rect x="232" y="288" width="236" height="38" fill="#e8e0cc"/>',
    '<text x="350" y="313" text-anchor="middle" font-family="\'Special Elite\', cursive" font-size="15" fill="#0d0d0b" textLength="212" lengthAdjust="spacingAndGlyphs">' + esc(j.sign) + '</text></g></g>',
    busker,
    walkers.map(function (w) { return '<circle class="tj-coin tj-a tj-c' + w.n + '" cx="0" cy="0" r="5" fill="#e8b84b" stroke="#0d0d0b" stroke-width="1.5"/>'; }).join(''),
    '<g class="tip-jar-notes" fill="#e8b84b"><text class="tj-a tj-note" x="420" y="236" font-size="28">&#9834;</text><text class="tj-a tj-note" x="452" y="200" font-size="22" style="animation-delay:-1.2s">&#9835;</text></g>',
    '</svg>'
  ].join('');
  const items = j.sessions.map(function (s, i) {
    return '      <li><button type="button" class="tip-jar-item' + (i === 0 ? ' is-current' : '') +
      '" data-src="' + esc(s.src) + '" data-title="' + esc(s.title) + '"><span class="tip-jar-item-title">' +
      esc(s.title) + '</span> <span class="tip-jar-item-date">' + esc(s.pretty) + '</span></button></li>';
  }).join('\n');
  const first = j.newest;
  const script = "(function(){var r=document.getElementById('tip-jar');if(!r)return;" +
    "var a=r.querySelector('audio'),c=r.querySelector('.tip-jar-case'),t=r.querySelector('.tip-jar-now-title'),b=r.querySelectorAll('.tip-jar-item'),n=0,i;" +
    "function label(){c.setAttribute('aria-label',(a.paused?'Play':'Pause')+' acoustic session: '+t.textContent);}" +
    "function pick(k,go){n=k;a.src=b[k].getAttribute('data-src');t.textContent=b[k].getAttribute('data-title');" +
    "for(i=0;i<b.length;i++){b[i].className=i===k?'tip-jar-item is-current':'tip-jar-item';}label();" +
    "if(go){var p=a.play();if(p&&p.catch){p.catch(function(){});}}}" +
    "c.addEventListener('click',function(){if(a.paused){var p=a.play();if(p&&p.catch){p.catch(function(){});}}else{a.pause();}});" +
    "for(i=0;i<b.length;i++){(function(k){b[k].addEventListener('click',function(){pick(k,true);});})(i);}" +
    "a.addEventListener('play',function(){r.classList.add('playing');r.classList.add('played');c.setAttribute('aria-pressed','true');label();});" +
    "a.addEventListener('pause',function(){r.classList.remove('playing');c.setAttribute('aria-pressed','false');label();});" +
    "a.addEventListener('ended',function(){if(n+1<b.length){pick(n+1,true);}});" +
    "if('IntersectionObserver' in window){new IntersectionObserver(function(e){if(!e[0].isIntersecting&&!a.paused){a.pause();}},{threshold:0}).observe(r);}" +
    "document.addEventListener('visibilitychange',function(){if(document.hidden&&!a.paused){a.pause();}});})();";
  return [
    '<section id="tip-jar" aria-labelledby="tip-jar-title">',
    '  <div class="tip-jar-inner">',
    '    <span class="section-label">Live acoustic sessions</span>',
    '    <h2 class="section-title" id="tip-jar-title">' + esc(j.heading) + '</h2>',
    '    <p class="tip-jar-line">' + esc(j.line) + '</p>',
    '    <button type="button" class="tip-jar-case" aria-pressed="false" aria-label="Play acoustic session: ' + esc(first.title) + '">' + svg + '</button>',
    '    <p class="tip-jar-now" aria-live="polite">Session: <span class="tip-jar-now-title">' + esc(first.title) + '</span></p>',
    '    <p class="tip-jar-date">Last uploaded ' + esc(first.pretty) + '</p>',
    j.sessions.length > 1 ? '    <ul class="tip-jar-list">\n' + items + '\n    </ul>' : '    <ul class="tip-jar-list" hidden>\n' + items + '\n    </ul>',
    '    <audio controls preload="none" src="' + esc(first.src) + '"></audio>',
    '    <a class="cta-btn cta-gold" href="' + esc(j.tip.url) + '" target="_blank" rel="noopener">' + esc(j.button) + '</a>',
    '  </div>',
    '  <style>' + css + '</style>',
    '  <script>' + script + '</script>',
    '</section>'
  ].join('\n');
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
console.log('[home]  wrote index.html -- ' + stamped.join(', ') +
  '; free song ' + (site.freeSong && site.freeSong.url ? 'ON' : 'off (url empty)') +
  '; video ' + ((site.video && site.video.youtubeId) || 'none'));
