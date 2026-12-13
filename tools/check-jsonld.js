// Validates the JSON-LD on every built page. Run it after a build:
//
//   npm run check:jsonld
//
// Build-time Node code, like the build scripts -- this never reaches the
// browser, so the site's client-side rules do not apply here. No dependencies:
// it needs nothing npm install has not already put in place, which is what
// lets a bare cloud machine run it.
//
// What it checks, and nothing more. These are the mistakes that actually ship:
//   - every <script type="application/ld+json"> block parses as JSON
//   - @context is schema.org
//   - every node carries an @type
//   - every bare { "@id": ... } reference resolves to a real node on that page
//   - every date field is ISO 8601
//   - every url / sameAs / image / logo value is an absolute https URL
//
// It deliberately does NOT try to be a schema.org conformance checker. Google's
// Rich Results Test is the authority on whether a type earns a rich result;
// this catches the broken-link and broken-shape errors before that ever runs.

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SKIP = ['node_modules', '.git', 'source-art', 'blog-src', 'merch-concepts', 'tools'];
const DATE_KEYS = ['datePublished', 'dateModified', 'uploadDate', 'startDate', 'endDate'];
const URL_KEYS = ['url', 'sameAs', 'image', 'logo', 'contentUrl', 'embedUrl'];
const ISO = /^\d{4}(-\d{2}-\d{2}(T[\d:.+\-Z]+)?)?$/;

const problems = [];
let blocks = 0;
let nodes = 0;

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

// Walks one JSON-LD tree, collecting @id definitions and references as it goes
// so a reference can be checked against the whole page, not just its own branch.
function walk(node, file, where, defined, referenced) {
  if (Array.isArray(node)) {
    node.forEach(function (v, i) {
      walk(v, file, where + '[' + i + ']', defined, referenced);
    });
    return;
  }
  if (!node || typeof node !== 'object') return;
  nodes++;

  const keys = Object.keys(node);
  if (node['@id']) {
    // A node that is nothing but an @id is a pointer at another node.
    if (keys.length === 1) referenced.push({ id: node['@id'], where: where });
    else if (!defined[node['@id']]) defined[node['@id']] = true;
  } else if (keys.length > 1 && !node['@type'] && !node['@context']) {
    problems.push(file + ' ' + where + ': node has no @type');
  }

  keys.forEach(function (k) {
    const v = node[k];
    if (DATE_KEYS.indexOf(k) !== -1 && typeof v === 'string' && !ISO.test(v)) {
      problems.push(file + ' ' + where + '.' + k + ': "' + v + '" is not ISO 8601');
    }
    if (URL_KEYS.indexOf(k) !== -1) {
      (Array.isArray(v) ? v : [v]).forEach(function (u) {
        if (typeof u !== 'string') return;
        if (!/^https?:\/\//.test(u)) {
          problems.push(file + ' ' + where + '.' + k + ': "' + u + '" is not an absolute URL');
        } else if (u.indexOf('http://') === 0) {
          problems.push(file + ' ' + where + '.' + k + ': "' + u + '" is not https');
        }
      });
    }
    walk(v, file, where + '.' + k, defined, referenced);
  });
}

const files = pages(ROOT, []).sort();
let withJsonLd = 0;

files.forEach(function (file) {
  const rel = path.relative(ROOT, file);
  const html = fs.readFileSync(file, 'utf8');
  const found = html.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g) || [];
  if (found.length) withJsonLd++;

  found.forEach(function (tag) {
    blocks++;
    const raw = tag.replace(/^<script type="application\/ld\+json">/, '').replace(/<\/script>$/, '');
    let data;
    try {
      data = JSON.parse(raw);
    } catch (err) {
      problems.push(rel + ': JSON-LD does not parse -- ' + err.message);
      return;
    }
    const ctx = data['@context'];
    if (ctx !== 'https://schema.org' && ctx !== 'http://schema.org') {
      problems.push(rel + ': @context is ' + JSON.stringify(ctx) + ', expected https://schema.org');
    }
    // @id references resolve per page: a node can only point at something the
    // same page defines, because that is all a consumer of this page can see.
    const defined = {};
    const referenced = [];
    walk(data['@graph'] || data, rel, '$', defined, referenced);
    referenced.forEach(function (r) {
      if (!defined[r.id]) {
        problems.push(rel + ' ' + r.where + ': @id "' + r.id + '" resolves to no node on this page');
      }
    });
  });
});

console.log('[jsonld] ' + withJsonLd + ' page(s) with JSON-LD, ' + blocks +
  ' block(s), ' + nodes + ' node(s)');

if (problems.length) {
  console.error('[jsonld] ' + problems.length + ' problem(s):');
  problems.forEach(function (m) { console.error('  - ' + m); });
  process.exit(1);
}
console.log('[jsonld] OK -- every block parses, @context correct, all @id references');
console.log('         resolve, all dates ISO 8601, all url/sameAs/image absolute https.');
