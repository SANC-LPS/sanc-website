// The "Support SANC" tip link, shared by every footer that shows it:
// build-merch.js (home footer + merch page), build-music.js (album pages) and
// blog-src/_data/tip.js (the blog).
//
// site.json owns the record: tip: { url, label }. An empty url means no link
// anywhere -- no button, no placeholder, no "#". A url that is set but is not an
// absolute https URL stops the build, because shipping a broken support link
// is worse than a loud failure Abe can fix in one edit.

const DEFAULT_LABEL = 'Support SANC';

function tipLink(site) {
  const t = (site && site.tip) || {};
  const url = String(t.url || '').trim();
  if (!url) return null;
  if (!/^https:\/\/[^\s"'<>]+$/.test(url)) {
    throw new Error('site.json tip.url must be an absolute https URL, got: ' + url);
  }
  return { url: url, label: String(t.label || '').trim() || DEFAULT_LABEL };
}

module.exports = { tipLink: tipLink, DEFAULT_LABEL: DEFAULT_LABEL };
