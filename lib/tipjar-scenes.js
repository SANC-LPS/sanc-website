// The drawn scene inside the home page tip jar. site.json tipJar.scene picks the room
// (street, coffee or church); tipJar.performer picks who plays in the indoor rooms
// (punk, emo, skater or metal). The street corner has its own busker, so it ignores the performer.

const street = require('./tipjar-scene.js');
const coffee = require('./tipjar-coffee.js');
const church = require('./tipjar-church.js');

const SCENES = { street: street, coffee: coffee, church: church };
const SCENE_IDS = Object.keys(SCENES);
const PERFORMERS = ['punk', 'emo', 'skater', 'metal'];

// palette (all optional, already validated by lib/tipjar.js): accent replaces the brand gold, paper is the
// banner colour, tint washes the whole picture. The default look is unchanged when none is given.
const BANNER_CENTRE = { street: 176, coffee: 0, church: 0 };
function xml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

// Guest artists: swap the SANC banner lettering for the guest's name (opts.bannerName). With no logo the
// SANC cross is dropped and the name is centred on the banner. Matches the banner text drawn by each scene.
function guestBanner(svg, scene, name, hasLogo) {
  const re = /<text x="(\d+)" y="(\d+)" text-anchor="middle" font-family="Bebas Neue,Impact,sans-serif" font-size="(\d+)" textLength="(\d+)" lengthAdjust="spacingAndGlyphs" fill="#0d0d0b">SECOND ADAM<\/text><text x="\d+" y="(\d+)"[^>]*font-size="(\d+)"[^>]*>&amp; THE NEW CREATIONS<\/text>/;
  const m = re.exec(svg);
  if (!m) throw new Error('guest banner: could not find the banner lettering in scene ' + scene);
  const x = hasLogo ? +m[1] : BANNER_CENTRE[scene], y1 = +m[2], s1 = +m[3], w = +m[4], y2 = +m[5];
  const up = name.toUpperCase();
  let lines;
  if (up.length <= 14) lines = [up];
  else {
    const words = up.split(' ');
    let best = null;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      const d = Math.abs(a.length - b.length);
      if (!best || d < best.d) best = { d: d, l: [a, b] };
    }
    lines = best ? best.l : [up.slice(0, Math.ceil(up.length / 2)), up.slice(Math.ceil(up.length / 2))];
  }
  const size = lines.length === 1 ? s1 : Math.round(s1 * 0.8);
  const ys = lines.length === 1 ? [Math.round(y1 + (y2 - y1) * 0.35)] : [y1 - 1, y2 + 1];
  const txt = lines.map(function (l, i) {
    const tl = Math.min(w, Math.round(l.length * size * 0.45));
    return '<text x="' + x + '" y="' + ys[i] + '" text-anchor="middle" font-family="Bebas Neue,Impact,sans-serif" font-size="' + size + '" textLength="' + tl + '" lengthAdjust="spacingAndGlyphs" fill="#0d0d0b">' + xml(l) + '</text>';
  }).join('');
  svg = svg.replace(re, txt);
  if (!hasLogo) svg = svg.replace('<path d="M-52 14v44M-66 28h28" stroke="#0d0d0b" stroke-width="6" stroke-linecap="round"/>', '').replace('<path d="M118 114v46M106 130h24" stroke="#0d0d0b" stroke-width="6" stroke-linecap="round"/>', '');
  return svg;
}

function build(scene, opts) {
  const id = scene || 'street';
  if (!SCENES[id]) throw new Error('site.json tipJar.scene must be one of ' + SCENE_IDS.join(', ') + ', got: ' + scene);
  const pal = (opts && opts.palette) || {};
  const out = SCENES[id].build(Object.assign({}, opts, { paper: pal.paper || null }));
  let svg = out.svg, css = out.css;
  if (opts && opts.bannerName) svg = guestBanner(svg, id, opts.bannerName, !!opts.logo);
  if (pal.accent) { svg = svg.split('#e8b84b').join(pal.accent); css = css.split('#e8b84b').join(pal.accent); }
  if (pal.tint) {
    const vig = '<rect width="600" height="380" fill="url(#tj-vig)"/>';
    svg = svg.replace(vig, '<rect width="600" height="380" fill="' + pal.tint + '" opacity=".2"/>' + vig);
  }
  return { svg: svg, css: css };
}

module.exports = { build: build, SCENE_IDS: SCENE_IDS, PERFORMERS: PERFORMERS };
