// The email signup link shown on the blog (front page and each post).
//
// site.json owns the record: newsletter: { url, label }. url is the hosted
// signup page the mailing service gives Abe. An empty url means no signup box
// anywhere -- no button, no placeholder, no "#". A url that is set but is not
// an absolute https URL stops the build, so a broken signup link never ships.

const DEFAULT_LABEL = 'Get new posts by email';

function newsletterLink(site) {
  const n = (site && site.newsletter) || {};
  const url = String(n.url || '').trim();
  if (!url) return null;
  if (!/^https:\/\/[^\s"'<>]+$/.test(url)) {
    throw new Error('site.json newsletter.url must be an absolute https URL, got: ' + url);
  }
  return { url: url, label: String(n.label || '').trim() || DEFAULT_LABEL };
}

module.exports = { newsletterLink: newsletterLink, DEFAULT_LABEL: DEFAULT_LABEL };
