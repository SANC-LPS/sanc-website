// Lets the BIR Open Mic embed (/embed/) be framed by approved collective sites only.
// The built page lists them in <meta name="embed-hosts"> (from collective.json members[].site). This turns that list
// into a frame-ancestors rule and drops the site-wide X-Frame-Options: SAMEORIGIN, which would block every host.
// With no approved site yet, only secondadamnewcreations.com itself may frame it.

export default async (request, context) => {
  const res = await context.next();
  const type = res.headers.get('content-type') || '';
  if (type.indexOf('text/html') < 0) return res;
  const html = await res.clone().text();
  const m = /<meta name="embed-hosts" content="([^"]*)"/.exec(html);
  const hosts = (m ? m[1] : '').split(/\s+/).filter(function (h) { return /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(h); });
  const ancestors = ["'self'"].concat(hosts.map(function (h) { return 'https://' + h + ' https://www.' + h; }));
  const out = new Response(html, res);
  out.headers.delete('X-Frame-Options');
  out.headers.set('Content-Security-Policy', 'frame-ancestors ' + ancestors.join(' '));
  out.headers.set('X-Robots-Tag', 'noindex, nofollow');
  out.headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  return out;
};

export const config = { path: ['/embed', '/embed/*'] };
