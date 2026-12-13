// Serves the built site the way Netlify does and checks that nothing 404s.
// Run it after a build:
//
//   npm run check:links
//
// Build-time Node code, like the build scripts. No dependencies and no network
// access: it starts a static server on a loopback port, asks it for every URL
// the site claims to have, and shuts it down. That is what lets a bare cloud
// machine run it -- the only thing it needs is the Node that built the site.
//
// netlify.toml sets publish = ".", so the repo root IS the document root here.
// The server below mirrors that, including "/dir/" -> "/dir/index.html".
//
// What it checks:
//   - every <loc> in sitemap.xml and blog/sitemap.xml returns 200
//   - every local asset referenced by a built page returns 200: src/href,
//     CSS url(), og:image / twitter:image, and JSON-LD image/logo/contentUrl
//
// A renamed image, a deleted mockup or a sitemap entry for a page that stopped
// being built all surface here as a non-200 before they reach a crawler.

const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.join(__dirname, '..');
const SITE_URL = 'https://secondadamnewcreations.com';
const SKIP = ['node_modules', '.git', 'source-art', 'blog-src', 'merch-concepts', 'tools'];
const ASSET = /\.(jpg|jpeg|png|webp|svg|gif|ico|css|js|xml|txt|pdf|woff2?)$/i;

const TYPES = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2'
};

function pages(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (e) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (SKIP.indexOf(e.name) === -1) pages(full, out);
    } else if (e.name.endsWith('.html')) {
      out.push(full);
    }
  });
  return out;
}

const server = http.createServer(function (req, res) {
  let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  // Nothing outside the document root is servable, exactly as on Netlify.
  if (file.indexOf(ROOT) !== 0 || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  res.end(fs.readFileSync(file));
});

function get(port, p) {
  return new Promise(function (resolve) {
    http.get({ host: '127.0.0.1', port: port, path: p }, function (res) {
      res.resume();
      res.on('end', function () { resolve(res.statusCode); });
    }).on('error', function (e) { resolve(e.message); });
  });
}

// Collect every URL the built site points at, with where it came from.
function collect() {
  const wanted = new Map();   // path -> [source, ...]
  // Resolves one reference to a site-root path, or null if it is not ours.
  // Off-site URLs, protocol-relative URLs and data:/mailto: are not this
  // check's business -- it only answers for files the repo is supposed to ship.
  function want(u, from, dir) {
    if (!u) return;
    let p = u;
    if (p.indexOf(SITE_URL) === 0) p = p.slice(SITE_URL.length) || '/';
    else if (p.indexOf('//') === 0 || /^[a-z][a-z0-9+.-]*:/i.test(p)) return;
    if (p.indexOf('/') !== 0) p = (dir || '/') + p;   // page-relative
    p = p.split('#')[0].split('?')[0];
    if (!p) return;
    if (!wanted.has(p)) wanted.set(p, []);
    if (wanted.get(p).indexOf(from) === -1) wanted.get(p).push(from);
  }

  ['sitemap.xml', path.join('blog', 'sitemap.xml')].forEach(function (rel) {
    const f = path.join(ROOT, rel);
    if (!fs.existsSync(f)) return;
    const xml = fs.readFileSync(f, 'utf8');
    (xml.match(/<loc>[^<]+<\/loc>/g) || []).forEach(function (m) {
      want(m.replace(/<\/?loc>/g, ''), rel);
    });
  });

  pages(ROOT, []).forEach(function (file) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    const dir = '/' + (path.dirname(rel) === '.' ? '' : path.dirname(rel) + '/');
    const html = fs.readFileSync(file, 'utf8');

    (html.match(/(?:src|href)="[^"]+"/g) || []).forEach(function (m) {
      const u = m.slice(m.indexOf('"') + 1, -1);
      if (!ASSET.test(u.split('?')[0])) return;
      want(u, rel, dir);
    });
    (html.match(/url\('[^']+'\)/g) || []).forEach(function (m) {
      want(m.slice(5, -2), rel + ' (css)');
    });
    (html.match(/<meta (?:property|name)="(?:og:image|twitter:image)" content="[^"]+"/g) || [])
      .forEach(function (m) { want(m.slice(m.lastIndexOf('"', m.length - 2) + 1, -1), rel + ' (og)'); });
    (html.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g) || []).forEach(function (tag) {
      (tag.match(/"(?:image|logo|contentUrl)":\s*"[^"]+"/g) || []).forEach(function (m) {
        want(m.slice(m.indexOf(': "') + 3, -1), rel + ' (json-ld)');
      });
    });
  });
  return wanted;
}

server.listen(0, '127.0.0.1', async function () {
  const port = server.address().port;
  const wanted = collect();
  const bad = [];
  for (const [p, from] of wanted) {
    const code = await get(port, p);
    if (code !== 200) bad.push({ p: p, code: code, from: from });
  }
  server.close();

  console.log('[links] checked ' + wanted.size + ' unique URL(s) from sitemap.xml, ' +
    'blog/sitemap.xml and every built page');
  if (bad.length) {
    console.error('[links] ' + bad.length + ' did not return 200:');
    bad.forEach(function (b) {
      console.error('  - ' + b.code + '  ' + b.p + '   <- ' + b.from.join(', '));
    });
    process.exit(1);
  }
  console.log('[links] OK -- every sitemap URL and every referenced local asset returns 200.');
});
