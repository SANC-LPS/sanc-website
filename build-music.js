// Generates one page per album at /music/<id>/ from music.json (editorial copy,
// track lists, credits) joined to merch.json (title, year, cover art, the
// Stream / Buy smart link, and that album's products).
//
// Build-time Node code, like build-merch.js and .eleventy.js -- this never
// reaches the browser, so the site's client-side rules (no template literals,
// ASCII-only) do not apply here. The pages it writes ship no JavaScript.
//
// Nothing here is a second copy of a merch fact: a title, a year, a cover or a
// price is read from merch.json, so a price on an album page can never drift
// from the merch page. Track lists and blurbs live in music.json because
// nothing else on the site holds them.

const fs = require('fs');
const path = require('path');
const { imageSize } = require('./lib/image-size.js');
const STREAM_SERVICES = require('./lib/stream-services.js');
const { tipLink } = require('./lib/tip.js');

const ROOT = __dirname;
const MUSIC = path.join(ROOT, 'music.json');
const MERCH = path.join(ROOT, 'merch.json');
const OUTDIR = path.join(ROOT, 'music');

const SITE_URL = 'https://secondadamnewcreations.com';
const BRAND = 'Second Adam & the New Creations';
const ARTIST_ID = SITE_URL + '/#artist';
const VISIBLE = ['live', 'coming-soon'];

// Mirrors merch.json's product types: the badge a card needs to say out loud.
const TYPE_BADGE = { music: 'Physical CD' };

// schema.org's albumReleaseType enumeration. Anything not in here is simply
// not claimed in the markup.
const RELEASE_TYPE = {
  EP: 'https://schema.org/EPRelease',
  Album: 'https://schema.org/AlbumRelease',
  Single: 'https://schema.org/SingleRelease'
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

// --- load + validate -----------------------------------------------------
const music = JSON.parse(fs.readFileSync(MUSIC, 'utf8'));
const merch = JSON.parse(fs.readFileSync(MERCH, 'utf8'));
const TIP = tipLink(JSON.parse(fs.readFileSync(path.join(__dirname, 'site.json'), 'utf8')));
const merchAlbums = {};
(merch.albums || []).forEach(function (a) { merchAlbums[a.id] = a; });
const problems = [];

const pages = (music.albums || []).map(function (m) {
  const a = merchAlbums[m.id];
  if (!a) {
    problems.push('music.json: no album "' + m.id + '" in merch.json');
    return null;
  }
  if (!a.cover) problems.push(m.id + ': merch.json album has no cover art');
  if (!m.tracks || !m.tracks.length) problems.push(m.id + ': no tracks');
  if (m.releaseDate && !/^\d{4}-\d{2}-\d{2}$/.test(m.releaseDate)) {
    problems.push(m.id + ': releaseDate must be YYYY-MM-DD or ""');
  }
  if (m.releaseDate && a.year && m.releaseDate.slice(0, 4) !== String(a.year)) {
    problems.push(m.id + ': releaseDate ' + m.releaseDate + ' is not in merch.json year ' + a.year);
  }
  if (m.releaseType && !RELEASE_TYPE[m.releaseType]) {
    problems.push(m.id + ': unknown releaseType "' + m.releaseType + '"');
  }
  if (!m.metaDescription) problems.push(m.id + ': no metaDescription');
  if (m.metaDescription && m.metaDescription.length > 160) {
    problems.push(m.id + ': metaDescription is ' + m.metaDescription.length +
      ' characters (keep it under 155)');
  }
  [m.artCreditUrl, (m.quote || {}).url].forEach(function (url) {
    if (url && !/^https:\/\//.test(url)) problems.push(m.id + ': "' + url + '" must be https');
  });
  const items = (merch.products || []).filter(function (p) {
    return p.album === m.id && VISIBLE.indexOf(p.status) !== -1;
  }).sort(function (x, y) { return (x.sortOrder || 0) - (y.sortOrder || 0); });
  return { meta: m, album: a, items: items };
}).filter(Boolean);

if (!pages.length) problems.push('music.json has no usable albums');

// Measure every image this build is about to write an <img> for. A file that
// cannot be measured is a build problem, not a guessed width.
function measure(src, who) {
  const file = path.join(ROOT, String(src).replace(/^\//, ''));
  if (!fs.existsSync(file)) {
    problems.push(who + ': missing image ' + src);
    return null;
  }
  try {
    return imageSize(file);
  } catch (err) {
    problems.push(who + ': cannot read size of ' + src + ' (' + err.message + ')');
    return null;
  }
}

pages.forEach(function (pg) {
  pg.coverSize = pg.album.cover ? measure(pg.album.cover, pg.meta.id + ' cover') : null;
  pg.items.forEach(function (p) {
    p._size = (p.images || []).length ? measure(p.images[0], p.id) : null;
    if (!p.images || !p.images.length) problems.push(p.id + ': no images');
  });
});

if (problems.length) {
  console.error('[music] cannot build the album pages:');
  problems.forEach(function (m) { console.error('  - ' + m); });
  process.exit(1);
}

// --- helpers -------------------------------------------------------------
// Escapes text going into an attribute or a text node. Blurbs are repo-owned
// copy that may carry entities and inline HTML, so they are NOT escaped.
function esc(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// JSON-LD is emitted as JSON, so the only escaping it needs is the one that
// stops a "</script>" inside a string from closing the block early.
function ld(obj) {
  return JSON.stringify(obj, null, 2).replace(/</g, '\\u003c');
}

function abs(url) {
  return /^https?:/.test(url) ? url : SITE_URL + url;
}

function longDate(iso) {
  const parts = iso.split('-');
  return MONTHS[Number(parts[1]) - 1] + ' ' + Number(parts[2]) + ', ' + parts[0];
}

function dims(size) {
  return size ? ' width="' + size.width + '" height="' + size.height + '"' : '';
}

function plural(n, word) {
  return n + ' ' + word + (n === 1 ? '' : 's');
}

// The subtitle under the H1: release type, date, song count, genre. Every
// part is dropped rather than defaulted when the data does not have it.
function albumLine(pg) {
  const m = pg.meta;
  return [
    m.releaseType || '',
    m.releaseDate ? longDate(m.releaseDate) : (pg.album.year ? String(pg.album.year) : ''),
    plural(m.tracks.length, 'song'),
    'Biblical indie rock'
  ].filter(Boolean).join(' &nbsp;&bull;&nbsp; ');
}

// The per-service links this album actually has, in lib/stream-services.js
// order. Empty slots in merch.json produce nothing -- the row only ever shows
// a service the record really links to.
function serviceLinks(a) {
  const stream = a.stream || {};
  return STREAM_SERVICES.filter(function (sv) { return stream[sv.key]; })
    .map(function (sv) { return { label: sv.label, url: stream[sv.key] }; });
}

function coverAlt(pg) {
  return pg.album.title + ' album cover art' +
    (pg.meta.artCredit ? ' by ' + pg.meta.artCredit : '');
}

// --- page pieces ---------------------------------------------------------
function productCard(p, pg) {
  const badge = TYPE_BADGE[p.type];
  const live = p.status === 'live' && p.etsyUrl;
  const lines = [];
  // The artwork is not a second link to the same listing: one link per card
  // keeps the tab order short and lets the image carry a real description
  // instead of the empty alt a decorative duplicate would need.
  lines.push('      <li class="product-card">');
  lines.push('        <div class="product-art">');
  lines.push('          <img src="' + esc(p.images[0]) + '" alt="' + esc(p.name) +
    ' &mdash; ' + esc(pg.album.title) + ' merch"' + dims(p._size) +
    ' loading="lazy" decoding="async">');
  lines.push('        </div>');
  if (badge) lines.push('        <span class="product-badge">' + esc(badge) + '</span>');
  lines.push('        <p class="product-name">' + esc(p.name) + '</p>');
  if (p.description) lines.push('        <p class="product-note">' + p.description + '</p>');
  if (p.price) lines.push('        <p class="product-price">' + esc(p.price) + '</p>');
  if (live) {
    // The visible words stay short; the hidden half tells a screen reader
    // which of a dozen identical "Shop on Etsy" links this one is.
    lines.push('        <a class="btn-buy" href="' + esc(p.etsyUrl) +
      '" target="_blank" rel="noopener">Shop on Etsy<span class="vh"> &mdash; ' +
      esc(p.name) + ', ' + esc(pg.album.title) + '</span> &rarr;</a>');
  } else {
    lines.push('        <p class="btn-soon">Coming soon</p>');
  }
  lines.push('      </li>');
  return lines.join('\n');
}

function merchSection(pg) {
  if (!pg.items.length) return '';
  return [
    '  <section class="album-merch" aria-labelledby="merch-heading">',
    '    <h2 id="merch-heading">' + esc(pg.album.title) + ' merch</h2>',
    '    <p class="section-note">Tees, posters and stickers built from the ' +
      esc(pg.album.title) + ' artwork. Printed to order and shipped from the Etsy shop.</p>',
    '    <ul class="merch-grid">',
    pg.items.map(function (p) { return productCard(p, pg); }).join('\n'),
    '    </ul>',
    '    <a class="album-link" href="/merch/?view=' + esc(pg.meta.id) + '">See all ' +
      esc(pg.album.title) + ' merch &rarr;</a>',
    '  </section>'
  ].join('\n');
}

function otherAlbums(pg) {
  const others = pages.filter(function (o) { return o.meta.id !== pg.meta.id; });
  if (!others.length) return '';
  return [
    '  <nav class="album-more" aria-labelledby="more-heading">',
    '    <h2 id="more-heading">More from Second Adam &amp; the New Creations</h2>',
    '    <ul>',
    others.map(function (o) {
      return '      <li><a href="/music/' + esc(o.meta.id) + '/">' + esc(o.album.title) +
        (o.album.year ? ' <span class="more-year">' + o.album.year + '</span>' : '') +
        '</a></li>';
    }).join('\n'),
    '      <li><a href="/merch/">All SANC merch</a></li>',
    '      <li><a href="/blog">The blog</a></li>',
    '    </ul>',
    '  </nav>'
  ].join('\n');
}

// --- structured data -----------------------------------------------------
function jsonLd(pg) {
  const m = pg.meta;
  const url = SITE_URL + '/music/' + m.id + '/';
  const album = {
    '@type': 'MusicAlbum',
    '@id': url + '#album',
    name: pg.album.title,
    url: url,
    genre: ['Biblical indie rock', 'Christian indie rock', 'Indie rock'],
    byArtist: { '@id': ARTIST_ID },
    numTracks: m.tracks.length,
    image: abs(pg.album.cover),
    description: m.metaDescription
  };
  if (m.releaseDate) album.datePublished = m.releaseDate;
  else if (pg.album.year) album.datePublished = String(pg.album.year);
  if (m.releaseType) album.albumReleaseType = RELEASE_TYPE[m.releaseType];
  // sameAs is this record everywhere else it lives: the smart link and every
  // per-service page merch.json knows about.
  const sameAs = (pg.album.smartUrl ? [pg.album.smartUrl] : [])
    .concat(serviceLinks(pg.album).map(function (l) { return l.url; }));
  if (sameAs.length) album.sameAs = sameAs;
  album.track = {
    '@type': 'ItemList',
    numberOfItems: m.tracks.length,
    itemListElement: m.tracks.map(function (t, i) {
      return {
        '@type': 'ListItem',
        position: i + 1,
        item: {
          '@type': 'MusicRecording',
          name: t,
          byArtist: { '@id': ARTIST_ID },
          inAlbum: { '@id': url + '#album' }
        }
      };
    })
  };

  const graph = [
    album,
    {
      '@type': 'MusicGroup',
      '@id': ARTIST_ID,
      name: BRAND,
      alternateName: 'SANC',
      url: SITE_URL + '/'
    },
    {
      '@type': 'BreadcrumbList',
      '@id': url + '#breadcrumbs',
      // ListItem.item takes a Thing, not a bare URL string: Google tolerates
      // the shorthand, schema.org does not, so each step is a WebPage node.
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home',
          item: { '@type': 'WebPage', '@id': SITE_URL + '/' } },
        { '@type': 'ListItem', position: 2, name: 'Music',
          item: { '@type': 'WebPage', '@id': SITE_URL + '/#music' } },
        { '@type': 'ListItem', position: 3, name: pg.album.title,
          item: { '@type': 'WebPage', '@id': url } }
      ]
    }
  ];
  return ld({ '@context': 'https://schema.org', '@graph': graph });
}

// --- page ----------------------------------------------------------------
function page(pg) {
  const m = pg.meta;
  const a = pg.album;
  const svcs = serviceLinks(a);
  const url = SITE_URL + '/music/' + m.id + '/';
  const title = a.title + (a.year ? ' (' + a.year + ')' : '') + ' | ' + BRAND;
  const desc = m.metaDescription;
  const cover = abs(a.cover);
  const credit = m.artCredit
    ? 'Album art by ' + (m.artCreditUrl
        ? '<a href="' + esc(m.artCreditUrl) + '" target="_blank" rel="noopener">' +
          esc(m.artCredit) + '</a>'
        : esc(m.artCredit)) + '. All music and writing by Abram Germano.'
    : 'All music and writing by Abram Germano.';

  const head = [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="UTF-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
    '<title>' + esc(title) + '</title>',
    '<meta name="description" content="' + esc(desc) + '">',
    '<link rel="canonical" href="' + url + '">',
    '<link rel="icon" href="/site-img/favicon.ico?v=3" sizes="48x48">',
    '<link rel="icon" href="/site-img/favicon.svg?v=3" type="image/svg+xml">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/site-img/apple-touch-icon.png?v=3">',
    '<link rel="manifest" href="/site-img/site.webmanifest">',
    '<meta property="og:site_name" content="' + esc(BRAND) + '">',
    '<meta property="og:type" content="music.album">',
    '<meta property="og:title" content="' + esc(a.title + (a.year ? ' (' + a.year + ')' : '')) + '">',
    '<meta property="og:description" content="' + esc(desc) + '">',
    '<meta property="og:url" content="' + url + '">',
    '<meta property="og:image" content="' + cover + '">',
    (pg.coverSize ? '<meta property="og:image:width" content="' + pg.coverSize.width + '">' : ''),
    (pg.coverSize ? '<meta property="og:image:height" content="' + pg.coverSize.height + '">' : ''),
    '<meta property="og:image:alt" content="' + esc(coverAlt(pg)) + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + esc(a.title + (a.year ? ' (' + a.year + ')' : '')) + '">',
    '<meta name="twitter:description" content="' + esc(desc) + '">',
    '<meta name="twitter:image" content="' + cover + '">',
    '<meta name="twitter:image:alt" content="' + esc(coverAlt(pg)) + '">',
    '<script type="application/ld+json">',
    jsonLd(pg),
    '</' + 'script>',
    '<link rel="preconnect" href="https://fonts.googleapis.com">',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    "<link href=\"https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Special+Elite&family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=IM+Fell+English:ital@0;1&display=swap\" rel=\"stylesheet\">",
    '<style>',
    CSS,
    '</style>',
    '</head>'
  ].filter(Boolean).join('\n');

  const body = [
    '<body>',
    '',
    '<nav class="site-nav">',
    '  <a href="/" class="nav-logo">',
    '    <span class="mark">SANC</span>',
    '    <span class="sub">Second Adam &amp; the New Creations</span>',
    '  </a>',
    '  <ul class="nav-links">',
    '    <li><a href="/#music" class="active">Music</a></li>',
    '    <li><a href="/blog">Blog</a></li>',
    '    <li><a href="/#connect">Connect</a></li>',
    '    <li><a href="/merch">Merch</a></li>',
    '  </ul>',
    '</nav>',
    '',
    '<main class="album-page">',
    '',
    '  <nav class="crumbs" aria-label="Breadcrumb">',
    '    <a href="/">Home</a> <span aria-hidden="true">&rsaquo;</span>',
    '    <a href="/#music">Music</a> <span aria-hidden="true">&rsaquo;</span>',
    '    <span aria-current="page">' + esc(a.title) + '</span>',
    '  </nav>',
    '',
    '  <header class="album-header">',
    '    <p class="eyebrow">Second Adam &amp; the New Creations</p>',
    '    <h1>' + esc(a.title) + '</h1>',
    '    <p class="album-line">' + albumLine(pg) + '</p>',
    '  </header>',
    '',
    '  <div class="album-top">',
    '    <img class="cover" src="' + esc(a.cover) + '" alt="' + esc(coverAlt(pg)) + '"' +
      dims(pg.coverSize) + ' decoding="async">',
    '    <div class="album-intro">',
    '      <p class="blurb">' + m.blurb + '</p>',
    (a.smartUrl
      ? '      <a class="btn-stream" href="' + esc(a.smartUrl) + '" target="_blank" rel="noopener">' +
        'Stream or buy ' + esc(a.title) + ' &rarr;</a>'
      : ''),
    // The explicit per-service row replaces the vague "and more" note: once
    // the real links exist, naming them beats describing them.
    (svcs.length
      ? '      <ul class="stream-links" aria-label="Listen to ' + esc(a.title) + ' on">\n' +
        svcs.map(function (l) {
          return '        <li><a href="' + esc(l.url) + '" target="_blank" rel="noopener">' +
            esc(l.label) + '</a></li>';
        }).join('\n') + '\n      </ul>'
      : (a.smartUrl
        ? '      <p class="stream-note">Spotify, Apple Music, Bandcamp, YouTube and more.</p>'
        : '')),
    '      <p class="credit">' + credit + '</p>',
    '    </div>',
    '  </div>',
    '',
    (a.bandcampEmbed && /^[0-9]+$/.test(String(a.bandcampEmbed.albumId))
      ? '  <section class="listen" aria-label="Listen to ' + esc(a.title) + '">\n' +
        '    <iframe title="Bandcamp player for ' + esc(a.title) + '" loading="lazy" src="https://bandcamp.com/EmbeddedPlayer/album=' + a.bandcampEmbed.albumId +
        '/size=large/bgcol=0d0d0b/linkcol=e8b84b/tracklist=false/artwork=small/transparent=true/" seamless>' +
        (a.bandcampEmbed.url ? '<a href="' + esc(a.bandcampEmbed.url) + '">' + esc(a.title) + ' on Bandcamp</a>' : '') + '</iframe>\n' +
        '  </section>\n'
      : ''),
    '  <section class="tracks" aria-labelledby="tracks-heading">',
    '    <h2 id="tracks-heading">Track list</h2>',
    '    <ol>',
    m.tracks.map(function (t) { return '      <li>' + esc(t) + '</li>'; }).join('\n'),
    '    </ol>',
    '  </section>',
    '',
    (m.quote ? [
      '  <figure class="pull-quote">',
      '    <blockquote><p>&ldquo;' + esc(m.quote.text) + '&rdquo;</p></blockquote>',
      '    <figcaption>' + (m.quote.url
        ? '<a href="' + esc(m.quote.url) + '" target="_blank" rel="noopener">' +
          esc(m.quote.source) + '</a>'
        : esc(m.quote.source)) + ', on ' + esc(a.title) + '</figcaption>',
      '  </figure>',
      ''
    ].join('\n') : ''),
    merchSection(pg),
    '',
    otherAlbums(pg),
    '',
    '</main>',
    '',
    '<footer>',
    '  <div class="footer-social">',
    '    <a href="https://open.spotify.com/artist/6xtc84WJH84h4D2CwfVB9e" target="_blank" rel="noopener">Spotify</a>',
    '    <a href="https://music.apple.com/us/artist/second-adam-the-new-creations/975245379" target="_blank" rel="noopener">Apple Music</a>',
    '    <a href="https://secondadamnewcreations.bandcamp.com" target="_blank" rel="noopener">Bandcamp</a>',
    '    <a href="https://soundcloud.com/secondadamnewcreations" target="_blank" rel="noopener">SoundCloud</a>',
    '    <a href="https://www.youtube.com/channel/UC_6oWltF9sMHT0SeILlD8kw" target="_blank" rel="noopener">YouTube</a>',
    '    <a href="https://www.instagram.com/secondadam_nc" target="_blank" rel="noopener">Instagram</a>',
    '    <a href="https://www.facebook.com/SecondAdamandtheNewCreations/" target="_blank" rel="noopener">Facebook</a>',
    '    <a href="https://x.com/SecondAdam_NC" target="_blank" rel="noopener">X / Twitter</a>',
    '    <a href="https://etsy.com/shop/SANCMERCH" target="_blank" rel="noopener">Etsy</a>',
    '  </div>',
    '  <p>&copy; <span class="yr">2026</span> Second Adam &amp; the New Creations &mdash; All music &amp; writings by Abram Germano</p>',
    '  <p>Poughkeepsie, New York &nbsp;&bull;&nbsp; #biblicalindierock</p>',
    '  <p>Booking &amp; press: <a href="mailto:secondadamnewcreations@gmail.com">secondadamnewcreations@gmail.com</a></p>',
    (TIP ? '  <p><a href="' + esc(TIP.url) + '" target="_blank" rel="noopener">' + esc(TIP.label) + '</a></p>' : ''),
    '</footer>',
    '',
    '<script>(function(){var y=new Date().getFullYear();var e=document.querySelectorAll(\'.yr\');for(var i=0;i<e.length;i++){e[i].textContent=y;}})();</' + 'script>',
    '<script src="/site-js/admin-menu.js" defer></' + 'script>',
    '<script src="/site-js/player.js" defer></' + 'script>',
    '</body>',
    '</html>',
    ''
  ].filter(function (line) { return line !== ''; }).join('\n');

  return head + '\n' + body;
}

// --- styles --------------------------------------------------------------
// Same palette, type and dark ground as the merch page. Inline, like every
// other page on this site: there is no shared stylesheet outside the blog.
const CSS = [
  '  :root {',
  '    --ink: #0d0d0b;',
  '    --charcoal: #1a1a18;',
  '    --parchment: #e8e0cc;',
  '    --gold: #e8b84b;',
  '    --amber: #c8872a;',
  '    --muted: #8a8070;',
  '  }',
  '  * { margin: 0; padding: 0; box-sizing: border-box; }',
  '  body {',
  '    background: var(--ink); color: var(--parchment);',
  "    font-family: 'IM Fell English', serif; min-height: 100vh;",
  '  }',
  '',
  '  /* Visually hidden, still read aloud: the half of a link label that says',
  '     which of several identical buttons this one is. */',
  '  .vh {',
  '    position: absolute; width: 1px; height: 1px; overflow: hidden;',
  '    clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap;',
  '  }',
  '',
  '  a { color: var(--gold); }',
  '',
  '  /* Scoped to the top bar by class: the breadcrumb and the "more from"',
  '     list are <nav> elements too, and a bare nav selector would lay them',
  '     out as sticky flex rows. */',
  '  .site-nav {',
  '    display: flex; align-items: center; justify-content: space-between;',
  '    padding: 1.25rem 2.5rem; border-bottom: 1px solid rgba(232,184,75,0.15);',
  '    position: sticky; top: 0; background: var(--ink); z-index: 100;',
  '  }',
  '  .nav-logo { display: flex; flex-direction: column; line-height: 1; text-decoration: none; }',
  "  .nav-logo .mark { font-family: 'Bebas Neue', sans-serif; font-size: 1.75rem; color: var(--gold); letter-spacing: 0.08em; }",
  "  .nav-logo .sub { font-family: 'Special Elite', cursive; font-size: 0.55rem; color: var(--parchment); letter-spacing: 0.18em; margin-top: 2px; }",
  '  .nav-links { display: flex; gap: 2rem; list-style: none; }',
  "  .nav-links a { font-family: 'Special Elite', cursive; font-size: 0.75rem; letter-spacing: 0.12em; color: var(--muted); text-decoration: none; text-transform: uppercase; transition: color 0.2s; }",
  '  .nav-links a:hover, .nav-links a.active { color: var(--gold); }',
  '',
  '  .album-page { max-width: 1100px; margin: 0 auto; padding: 0 2rem 4rem; }',
  '',
  '  .crumbs {',
  "    font-family: 'Special Elite', cursive; font-size: 0.6rem; letter-spacing: 0.18em;",
  '    text-transform: uppercase; color: var(--muted); padding: 2rem 0 0;',
  '  }',
  '  .crumbs a { color: var(--muted); text-decoration: none; }',
  '  .crumbs a:hover { color: var(--gold); }',
  '  .crumbs span[aria-current] { color: var(--parchment); }',
  '',
  '  .album-header { padding: 2rem 0 2.5rem; border-bottom: 1px solid rgba(232,184,75,0.1); }',
  '  .eyebrow {',
  "    font-family: 'Special Elite', cursive; font-size: 0.62rem; letter-spacing: 0.3em;",
  '    text-transform: uppercase; color: var(--amber); margin-bottom: 0.9rem;',
  '  }',
  '  .album-header h1 {',
  "    font-family: 'Bebas Neue', sans-serif; font-size: clamp(2.8rem, 9vw, 5.5rem);",
  '    line-height: 0.95; letter-spacing: 0.06em; color: var(--gold);',
  '  }',
  '  .album-line {',
  "    font-family: 'Special Elite', cursive; font-size: 0.68rem; letter-spacing: 0.2em;",
  '    text-transform: uppercase; color: var(--muted); margin-top: 1rem;',
  '  }',
  '',
  '  .album-top { display: flex; gap: 2.5rem; align-items: flex-start; padding: 2.5rem 0; }',
  '  .cover {',
  '    width: 340px; flex: none; height: auto; display: block;',
  '    border: 1px solid rgba(232,184,75,0.25);',
  '  }',
  '  .album-intro { flex: 1; min-width: 0; }',
  '  .blurb { font-size: 1.02rem; line-height: 1.85; color: var(--parchment); }',
  '  .btn-stream {',
  '    display: inline-block; margin-top: 1.8rem;',
  '    padding: 0.95rem 1.8rem; background: var(--gold); color: var(--ink);',
  "    font-family: 'Bebas Neue', sans-serif; font-size: 1.1rem; letter-spacing: 0.14em;",
  '    text-transform: uppercase; text-decoration: none;',
  '    transition: background 0.2s, transform 0.2s;',
  '  }',
  '  .btn-stream:hover { background: var(--lantern, #f5d060); transform: translateY(-2px); }',
  '  .btn-stream:focus-visible { outline: 2px solid var(--parchment); outline-offset: 3px; }',
  '  .stream-links {',
  '    list-style: none; display: flex; flex-wrap: wrap;',
  '    gap: 0.5rem; margin-top: 1.1rem;',
  '  }',
  '  .stream-links a {',
  '    display: block; padding: 0.4rem 0.85rem;',
  '    border: 1px solid rgba(232,184,75,0.35); color: var(--parchment);',
  "    font-family: 'Special Elite', cursive; font-size: 0.6rem;",
  '    letter-spacing: 0.14em; text-transform: uppercase; text-decoration: none;',
  '    transition: border-color 0.2s, color 0.2s, background 0.2s;',
  '  }',
  '  .stream-links a:hover {',
  '    border-color: var(--gold); color: var(--gold); background: rgba(232,184,75,0.08);',
  '  }',
  '  .stream-links a:focus-visible { outline: 2px solid var(--parchment); outline-offset: 2px; }',
  '  .stream-note, .credit {',
  "    font-family: 'Special Elite', cursive; font-size: 0.62rem; letter-spacing: 0.14em;",
  '    text-transform: uppercase; color: var(--muted); margin-top: 0.9rem; line-height: 1.9;',
  '  }',
  '  .credit { margin-top: 1.6rem; }',
  '  .credit a { color: var(--muted); }',
  '  .credit a:hover { color: var(--gold); }',
  '',
  '  .listen { padding: 0 0 2rem; }',
  '  .listen iframe { display: block; border: 0; width: 100%; max-width: 700px; height: 120px; margin: 0 auto; }',
  '  .tracks { padding: 2.5rem 0; border-top: 1px solid rgba(232,184,75,0.1); }',
  '  h2 {',
  "    font-family: 'Bebas Neue', sans-serif; font-size: 1.9rem; letter-spacing: 0.1em;",
  '    color: var(--gold); text-transform: uppercase;',
  '  }',
  '  .tracks ol { list-style: none; counter-reset: track; margin-top: 1.5rem; max-width: 620px; }',
  '  .tracks li {',
  '    counter-increment: track; display: flex; gap: 1.1rem; align-items: baseline;',
  '    padding: 0.85rem 0; border-bottom: 1px solid rgba(232,184,75,0.08);',
  '    font-size: 1.05rem;',
  '  }',
  '  .tracks li::before {',
  '    content: counter(track, decimal-leading-zero);',
  "    font-family: 'Bebas Neue', sans-serif; color: var(--amber);",
  '    font-size: 0.95rem; letter-spacing: 0.1em; flex: none; min-width: 1.8rem;',
  '  }',
  '',
  '  .pull-quote { padding: 1rem 0 2.5rem; max-width: 620px; }',
  '  .pull-quote blockquote p {',
  "    font-family: 'Playfair Display', serif; font-style: italic; font-size: 1.4rem;",
  '    color: var(--parchment); line-height: 1.6;',
  '  }',
  '  .pull-quote figcaption {',
  "    font-family: 'Special Elite', cursive; font-size: 0.6rem; letter-spacing: 0.2em;",
  '    text-transform: uppercase; color: var(--muted); margin-top: 0.9rem;',
  '  }',
  '  .pull-quote figcaption a { color: var(--muted); }',
  '  .pull-quote figcaption a:hover { color: var(--gold); }',
  '',
  '  .album-merch { padding: 2.5rem 0 1rem; border-top: 1px solid rgba(232,184,75,0.1); }',
  '  .section-note { color: var(--muted); font-size: 0.95rem; line-height: 1.8; margin-top: 0.9rem; max-width: 620px; }',
  '  .merch-grid {',
  '    list-style: none; display: grid; margin-top: 2rem; gap: 1px;',
  '    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));',
  '  }',
  '  /* The hairline rides each card rather than the grid behind it, so the',
  '     empty cells in a part-filled last row stay invisible. */',
  '  .product-card {',
  '    background: var(--ink); padding: 1.1rem 1.1rem 1.4rem;',
  '    display: flex; flex-direction: column; position: relative;',
  '    box-shadow: 0 0 0 1px rgba(232,184,75,0.12);',
  '  }',
  '  .product-art { display: block; background: var(--charcoal); }',
  '  .product-art img { width: 100%; height: auto; display: block; }',
  '  .product-badge {',
  '    position: absolute; top: 1.5rem; left: 1.5rem;',
  '    background: var(--gold); color: var(--ink); padding: 0.25rem 0.55rem;',
  "    font-family: 'Special Elite', cursive; font-size: 0.5rem; letter-spacing: 0.16em;",
  '    text-transform: uppercase;',
  '  }',
  '  .product-name {',
  "    font-family: 'Bebas Neue', sans-serif; font-size: 1.15rem; letter-spacing: 0.08em;",
  '    color: var(--parchment); text-transform: uppercase; margin-top: 0.9rem;',
  '  }',
  '  .product-note { font-size: 0.82rem; color: var(--muted); line-height: 1.7; margin-top: 0.45rem; }',
  '  .product-note a { color: var(--muted); }',
  '  .product-price {',
  "    font-family: 'Bebas Neue', sans-serif; font-size: 1.1rem; letter-spacing: 0.1em;",
  '    color: var(--gold); margin-top: 0.7rem;',
  '  }',
  '  .btn-buy {',
  '    display: block; margin-top: auto; margin-top: 0.9rem; text-align: center;',
  '    border: 1px solid var(--gold); color: var(--gold); text-decoration: none;',
  "    padding: 0.6rem 0.8rem; font-family: 'Bebas Neue', sans-serif;",
  '    font-size: 0.9rem; letter-spacing: 0.14em; text-transform: uppercase;',
  '    transition: background 0.2s, color 0.2s;',
  '  }',
  '  .btn-buy:hover { background: var(--gold); color: var(--ink); }',
  '  .btn-buy:focus-visible { outline: 2px solid var(--parchment); outline-offset: 2px; }',
  '  .btn-soon {',
  "    margin-top: 0.9rem; font-family: 'Special Elite', cursive; font-size: 0.6rem;",
  '    letter-spacing: 0.2em; text-transform: uppercase; color: var(--muted);',
  '  }',
  '  .album-link, .album-more a {',
  "    font-family: 'Special Elite', cursive; font-size: 0.65rem; letter-spacing: 0.2em;",
  '    text-transform: uppercase; color: var(--gold); text-decoration: none;',
  '  }',
  '  .album-link { display: inline-block; margin-top: 2rem; border-bottom: 1px solid rgba(232,184,75,0.4); padding-bottom: 0.2rem; }',
  '  .album-link:hover, .album-more a:hover { color: var(--parchment); }',
  '',
  '  .album-more { padding: 2.5rem 0 0; border-top: 1px solid rgba(232,184,75,0.1); margin-top: 2.5rem; }',
  '  .album-more ul { list-style: none; display: flex; flex-wrap: wrap; gap: 1.6rem; margin-top: 1.4rem; }',
  "  .more-year { color: var(--muted); font-family: 'Special Elite', cursive; font-size: 0.55rem; }",
  '',
  '  footer {',
  '    border-top: 1px solid rgba(232,184,75,0.15); padding: 3rem 2rem;',
  '    text-align: center; color: var(--muted); font-size: 0.8rem; line-height: 2;',
  '  }',
  '  .footer-social { display: flex; flex-wrap: wrap; justify-content: center; gap: 1.2rem; margin-bottom: 1.6rem; }',
  "  .footer-social a { font-family: 'Special Elite', cursive; font-size: 0.6rem; letter-spacing: 0.18em; text-transform: uppercase; color: var(--muted); text-decoration: none; }",
  '  .footer-social a:hover { color: var(--gold); }',
  '  footer a { color: var(--gold); text-decoration: none; }',
  '',
  '  @media (max-width: 860px) {',
  '    .site-nav { padding: 1rem 1.25rem; }',
  '    .nav-links { gap: 1rem; }',
  '    .album-page { padding: 0 1.1rem 3rem; }',
  '    .album-top { flex-direction: column; gap: 1.6rem; }',
  '    .cover { width: 100%; max-width: 420px; }',
  '    .merch-grid { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }',
  '    .product-card { padding: 0.8rem 0.8rem 1.1rem; }',
  '  }'
].join('\n');

// --- write ---------------------------------------------------------------
const written = [];
pages.forEach(function (pg) {
  const dir = path.join(OUTDIR, pg.meta.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page(pg));
  written.push('/music/' + pg.meta.id + '/ (' + pg.meta.tracks.length + ' tracks, ' +
    pg.items.length + ' product(s))');
});

console.log('[music] wrote ' + written.length + ' album page(s):');
written.forEach(function (w) { console.log('        ' + w); });
