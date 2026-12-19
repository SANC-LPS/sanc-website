// Generates sitemap.xml at the site root, listing every page meant for search.
//
// Build-time Node code -- it never reaches the browser. Runs before Eleventy,
// so the blog's URLs are derived from blog-src (the source of the posts) and
// not from blog/ (Eleventy's output, which is gitignored and may not exist
// yet). Every other URL is checked against a file on disk, so a page that
// stops being built cannot quietly stay in the sitemap.
//
// Deliberately NOT listed: /admin/ (the CMS), /merch-concepts/ (an internal
// working page, noindex), 404.html, and the feeds and sitemaps themselves.

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SITE_URL = 'https://secondadamnewcreations.com';
const OUT = path.join(ROOT, 'sitemap.xml');
const POSTS = path.join(ROOT, 'blog-src', 'posts');

const problems = [];
const urls = [];

// url: the public path. file: the file on disk that must exist for that path
// to be real -- null for a page Eleventy writes after this script runs.
function add(url, file, lastmod) {
  if (file) {
    const full = path.join(ROOT, file);
    if (!fs.existsSync(full)) {
      problems.push(url + ': no ' + file + ' -- not adding a URL that 404s');
      return;
    }
  }
  urls.push({ loc: SITE_URL + url, lastmod: lastmod || '' });
}

add('/', 'index.html');

// The album pages, in the order music.json lists them (newest first).
const music = JSON.parse(fs.readFileSync(path.join(ROOT, 'music.json'), 'utf8'));
(music.albums || []).forEach(function (a) {
  add('/music/' + a.id + '/', path.join('music', a.id, 'index.html'));
});

add('/merch/', path.join('merch', 'index.html'));

// Open Mic sessions: listed only when the page carries the tip jar (without one it is noindex).
(function () {
  const f = path.join(ROOT, 'open-mic', 'index.html');
  if (fs.existsSync(f) && fs.readFileSync(f, 'utf8').indexOf('id="tip-jar"') >= 0) add('/open-mic/', path.join('open-mic', 'index.html'));
})();

// Eleventy writes these from blog-src after this script runs, so they are
// listed against their templates rather than their output.
add('/blog/', path.join('blog-src', 'index.njk'));
['theology', 'music', 'culture'].forEach(function (cat) {
  add('/blog/' + cat + '/', path.join('blog-src', 'categories.njk'));
});

// One URL per post. posts.11tydata.js flattens the permalink to the file
// slug, so blog-src/posts/<slug>.md is served at /blog/<slug>/.
fs.readdirSync(POSTS).filter(function (f) { return /\.md$/.test(f); }).sort()
  .forEach(function (f) {
    const body = fs.readFileSync(path.join(POSTS, f), 'utf8');
    const m = /^date:\s*(.+)$/m.exec(body.split(/^---\s*$/m)[1] || '');
    let lastmod = '';
    if (m) {
      const when = new Date(m[1].trim().replace(/^['"]|['"]$/g, ''));
      // An unparseable date is left out rather than stamped as "now": a wrong
      // lastmod is worse than none.
      if (!isNaN(when.getTime())) lastmod = when.toISOString();
      else problems.push(f + ': cannot parse date "' + m[1].trim() + '"');
    }
    add('/blog/' + f.replace(/\.md$/, '') + '/', path.join('blog-src', 'posts', f), lastmod);
  });

add('/signal/', path.join('signal', 'index.html'));
add('/signal/hunt/', path.join('signal', 'hunt', 'index.html'));

if (problems.length) {
  console.error('[sitemap] cannot write sitemap.xml:');
  problems.forEach(function (m) { console.error('  - ' + m); });
  process.exit(1);
}

const xml = ['<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
  .concat(urls.map(function (u) {
    return ['  <url>', '    <loc>' + u.loc + '</loc>',
      (u.lastmod ? '    <lastmod>' + u.lastmod + '</lastmod>' : ''),
      '  </url>'].filter(Boolean).join('\n');
  }), ['</urlset>', '']).join('\n');

fs.writeFileSync(OUT, xml);
console.log('[sitemap] wrote sitemap.xml -- ' + urls.length + ' URL(s)');
