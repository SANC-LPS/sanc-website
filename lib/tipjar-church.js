// The church tip-jar scene: a plain Protestant sanctuary with a large stained-glass window, wooden pews, the artist
// in the front-left corner, a few people in the pews who get up and toss a coin into the bucket by his stool, and
// little kids dancing and playing. build(opts) returns { svg, css }; opts.logo and opts.look as in tipjar-coffee.js.
const C = require('./tipjar-parts.js');
const D = '#0d0d0b', CREAM = '#e8e0cc', GOLD = '#e8b84b', PERIOD = C.PERIOD;
const BUCKET = [208, 332];
const WALKS = [
  { n: 1, seat: [470, 360], spot: [262, 346], face: -1, coat: '#4a483f', hair: 'M-9 -150Q0 -162 9 -150L8 -146Q0 -152 -8 -146Z', hairc: '#2c1912',
    ev: [{ t0: 3.0, arrive: 5.6, toss: 6.4, leave: 7.4, end: 10.0 }, { t0: 21.0, arrive: 23.4, toss: 24.0, leave: 25.2, end: 27.6 }, { t0: 33.5, arrive: 35.7, toss: 36.5, leave: 37.2, end: 39.4 }] },
  { n: 2, seat: [388, 318], spot: [248, 338], face: -1, coat: '#6e644c', hair: 'M-9 -150Q0 -163 9 -150L8 -146Q0 -153 -8 -146Z', hairc: '#1a1a18', band: true,
    ev: [{ t0: 12.0, arrive: 14.0, toss: 14.7, leave: 15.9, end: 17.9 }, { t0: 28.0, arrive: 29.8, toss: 30.4, leave: 31.0, end: 32.8 }] }
];

// stained glass: leaded panes in muted jewel tones, a plain cross in the middle
function glass(cx, top, w, h, id, cross) {
  const cols = ['#7a2a2a', '#1f3b6b', '#b8860b', '#2f5a3a', '#5a2e6b', '#8a4a1c'];
  const r = w / 2, bot = top + h, spring = top + r;
  let p = '', k = 0;
  const rows = Math.round((bot - spring) / 22), colsN = Math.round(w / 22);
  for (let j = 0; j < rows; j++) for (let i = 0; i < colsN; i++) {
    const x = cx - r + i * (w / colsN), y = spring + j * ((bot - spring) / rows);
    p += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (w / colsN).toFixed(1) + '" height="' + ((bot - spring) / rows).toFixed(1) + '" fill="' + cols[(i * 2 + j * 3 + k++) % cols.length] + '"/>';
  }
  // arch: wedge panes radiating from the spring line
  let arch = '';
  for (let a = 0; a < 6; a++) {
    const a0 = Math.PI + a * Math.PI / 6, a1 = a0 + Math.PI / 6;
    const x0 = cx + r * Math.cos(a0), y0 = spring + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = spring + r * Math.sin(a1);
    arch += '<path d="M' + cx + ' ' + spring + 'L' + x0.toFixed(1) + ' ' + y0.toFixed(1) + 'A' + r + ' ' + r + ' 0 0 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'Z" fill="' + cols[(a + 2) % cols.length] + '"/>';
  }
  const clip = '<clipPath id="' + id + '"><path d="M' + (cx - r) + ' ' + bot + 'V' + spring + 'A' + r + ' ' + r + ' 0 0 1 ' + (cx + r) + ' ' + spring + 'V' + bot + 'Z"/></clipPath>';
  const lead = '<g stroke="#0d0d0b" stroke-width="2" fill="none"><path d="M' + (cx - r) + ' ' + bot + 'V' + spring + 'A' + r + ' ' + r + ' 0 0 1 ' + (cx + r) + ' ' + spring + 'V' + bot + 'Z" stroke-width="5"/>' +
    '<path d="M' + cx + ' ' + (top) + 'V' + bot + 'M' + (cx - r) + ' ' + (spring + 22) + 'H' + (cx + r) + 'M' + (cx - r) + ' ' + (spring + 66) + 'H' + (cx + r) + '"/></g>';
  const crs = cross ? '<g stroke="#e8e0cc" stroke-width="7" stroke-linecap="round" opacity=".9"><path d="M' + cx + ' ' + (spring - 10) + 'V' + (bot - 24) + 'M' + (cx - 22) + ' ' + (spring + 30) + 'H' + (cx + 22) + '"/></g><circle cx="' + cx + '" cy="' + (spring + 30) + '" r="12" fill="none" stroke="#e8b84b" stroke-width="2.5"/>' : '';
  return clip + '<g clip-path="url(#' + id + ')">' + p + arch + '<rect x="' + (cx - r) + '" y="' + top + '" width="' + w + '" height="' + h + '" fill="#000" opacity=".22"/></g>' + crs + lead;
}

function pew(y, x0, x1, wall) {
  // a long wooden pew seen from the side: back panel, seat, end panel at the aisle (left) end
  return '<rect x="' + x0 + '" y="' + (y - 34) + '" width="' + (x1 - x0) + '" height="34" fill="#3a2614" stroke="' + D + '" stroke-width="1.6"/>' +
    '<rect x="' + x0 + '" y="' + (y - 4) + '" width="' + (x1 - x0) + '" height="8" fill="#5a3b1c" stroke="' + D + '" stroke-width="1.4"/>' +
    '<rect x="' + (x0 - 6) + '" y="' + (y - 38) + '" width="9" height="52" rx="2" fill="#4a3018" stroke="' + D + '" stroke-width="1.5"/>';
}

function pewFront(y, x0, x1) {
  return '<rect x="' + x0 + '" y="' + (y + 4) + '" width="' + (x1 - x0) + '" height="18" fill="#2c1c0e" stroke="' + D + '" stroke-width="1.5"/><rect x="' + x0 + '" y="' + (y + 4) + '" width="' + (x1 - x0) + '" height="3" fill="#5a3b1c"/>';
}

function build(opts) {
  opts = opts || {};
  const look = ['emo', 'skater', 'metal'].indexOf(opts.look) >= 0 ? opts.look : 'punk';
  const css = [
    '#tip-jar .tj-coin{opacity:0}',
    '@keyframes tj-strum{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}',
    '@keyframes tj-tap{0%,100%{transform:rotate(0)}50%{transform:rotate(-5deg)}}',
    '@keyframes tj-bob{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}',
    '@keyframes tj-sway{0%,100%{transform:skewX(-1.2deg)}50%{transform:skewX(1.2deg)}}',
    '@keyframes tj-rays{0%,100%{opacity:.55}50%{opacity:.8}}',
    '@keyframes tj-note{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}',
    '@keyframes tj-nod{0%,100%{transform:rotate(0)}50%{transform:rotate(2.5deg)}}',
    C.motion(WALKS, BUCKET),
    C.KIDS_CSS,
    C.CHANGE_CSS,
    '#tip-jar .tj-strum{transform-box:fill-box;transform-origin:50% 0;animation:tj-strum .5s ease-in-out infinite}',
    '#tip-jar .tj-tap{transform-box:fill-box;transform-origin:0 0;animation:tj-tap .7s ease-in-out infinite}',
    '#tip-jar .tj-head{transform-box:fill-box;transform-origin:50% 100%;animation:tj-bob 1.4s ease-in-out infinite}',
    '#tip-jar .tj-sway{transform-box:fill-box;transform-origin:50% 0;animation:tj-sway 4s ease-in-out infinite}',
    '#tip-jar .tj-rays{animation:tj-rays 6s ease-in-out infinite}',
    '#tip-jar .tj-nod{transform-box:fill-box;transform-origin:50% 100%;animation:tj-nod 3.6s ease-in-out infinite}',
    '#tip-jar .tj-note{animation:tj-note 2.4s ease-in-out infinite}',
    '#tip-jar .tj-a{animation-play-state:paused}',
    '#tip-jar.playing .tj-a{animation-play-state:running}',
    '@media (prefers-reduced-motion:reduce){#tip-jar .tj-a{animation:none!important}#tip-jar .tj-coin{display:none}}'
  ].join('\n');

  // pew people, facing left toward the artist; tossers are the two with a "tj-sa" class
  const person = function (x, y, s, top, hairc, cls, skin) {
    return '<g' + (cls ? ' class="tj-a ' + cls + '"' : '') + ' transform="translate(' + x + ' ' + y + ') scale(-1 1)">' +
      C.seated({ s: s, top: top, skin: skin, nochair: true, nomug: true, hair: '<path d="M-11 -120Q0 -133 11 -120L10 -113Q0 -120 -10 -113Z" fill="' + hairc + '"/>' }) + '</g>';
  };
  const svg = [
    '<svg viewBox="0 0 600 380" width="600" height="380" focusable="false" aria-hidden="true">',
    '<defs><linearGradient id="tj-ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd34e" stop-opacity=".30"/><stop offset="1" stop-color="#ffd34e" stop-opacity="0"/></linearGradient>',
    '<radialGradient id="tj-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd34e" stop-opacity=".28"/><stop offset="1" stop-color="#ffd34e" stop-opacity="0"/></radialGradient>',
    '<radialGradient id="tj-vig" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></radialGradient></defs>',
    '<rect width="600" height="380" fill="#0d0d0b"/>',
    // plaster wall with wood wainscot
    '<rect width="600" height="254" fill="#1c1a17"/><rect y="170" width="600" height="84" fill="#2a1d12"/><path d="M0 170H600" stroke="#5a3b1c" stroke-width="5"/>',
    '<g stroke="#1a130c" stroke-width="2"><path d="M60 175V254M120 175V254M180 175V254M240 175V254M300 175V254M360 175V254M420 175V254M480 175V254M540 175V254"/></g>',
    // floor: dark boards
    '<rect y="252" width="600" height="128" fill="#241911"/><g stroke="#1a130c" stroke-width="1.4"><path d="M0 268H600M0 286H600M0 306H600M0 330H600M0 358H600"/></g>',
    // large stained glass window (centre-right) and two narrow ones
    glass(360, 16, 150, 200, 'tj-g1', true),
    glass(528, 40, 64, 150, 'tj-g2', false),
    '<rect x="318" y="214" width="84" height="6" fill="#4a483f" stroke="' + D + '" stroke-width="1.4"/>',
    // light from the big window onto the floor
    '<g class="tj-a tj-rays"><path d="M300 216L220 330L340 330Z" fill="url(#tj-ray)"/><path d="M360 216L330 340L430 340Z" fill="url(#tj-ray)" opacity=".7"/><path d="M420 216L450 330L520 330Z" fill="url(#tj-ray)" opacity=".5"/></g>',
    // banner on the wall above the artist (left corner)
    '<path d="M30 20H230" stroke="#6b4e1e" stroke-width="4"/><g transform="translate(130 20) scale(1.25)">' + C.banner(opts.logo, opts.paper) + '</g>',
    // plain wooden cross on the wall above the window? (kept in the glass) - a small lectern at the corner
    '<ellipse cx="120" cy="300" rx="130" ry="50" fill="url(#tj-glow)"/>',
    // chancel step in the front-left corner, performer
    '<rect x="30" y="286" width="200" height="16" fill="#3a2a1a" stroke="' + D + '" stroke-width="1.5"/><path d="M30 286H230L218 272H42Z" fill="#4a3522" stroke="' + D + '" stroke-width="1.5"/>',
    '<g transform="translate(140 286) scale(1.05)">' + C.performer(look) + '</g>',
    // bucket beside the stool
    '<ellipse cx="208" cy="343" rx="26" ry="5" fill="#000" opacity=".5"/>',
    '<path d="M192 316L224 316L220 342L196 342Z" fill="#6f6b5d" stroke="' + D + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M193 324H223M195 334H221" stroke="' + D + '" stroke-opacity=".45" stroke-width="1.2"/>',
    '<ellipse cx="208" cy="316" rx="16" ry="4" fill="#2c1912" stroke="' + D + '" stroke-width="1.4"/><g fill="#ffd34e" stroke="' + D + '" stroke-width=".7"><circle cx="202" cy="316" r="2.4"/><circle cx="209" cy="317" r="2.4"/><circle cx="214" cy="315.5" r="2.4"/></g>',
    '<path d="M192 318Q208 298 224 318" fill="none" stroke="#8c8777" stroke-width="1.6"/>',
    // pews: back, middle, front rows (people sit in profile, facing the corner)
    pew(274, 300, 600), person(540, 274, .62, '#5a5648', '#2c1912', null), person(470, 274, .62, '#3e3d36', '#8c8777', null, '#c9a98a'), pewFront(274, 300, 600),
    pew(318, 330, 600), person(560, 318, .8, '#6e644c', '#1a1a18', null), person(388, 318, .8, '#4a483f', '#2c1912', 'tj-sa2'), pewFront(318, 330, 600),
    pew(364, 360, 600), person(560, 362, .95, '#3e3d36', '#1a1a18', null), person(470, 362, .95, '#6e644c', '#1a1a18', 'tj-sa1'), pewFront(364, 360, 600),
    C.kidDancer({ x: 46, y: 350, s: .62, top: '#8a4a1c', skirt: true, hair: '#2c1912', delay: 0 }) + C.kidDancer({ x: 94, y: 358, s: .58, top: '#3a6ea5', hair: '#6b4e1e', delay: .3 }) + C.kidBlocks({ x: 130, y: 374, s: .6, top: '#5a7a4a', hair: '#1a1a18', delay: 0 }),
    WALKS.map(function (w) { return '<g class="tj-a tj-wk' + w.n + '"><g class="tj-a tj-dr' + w.n + '">' + C.walker(w) + '</g></g>'; }).join(''),
    WALKS.map(function (c) { return '<g class="tj-coin tj-a tj-k' + c.n + '"><circle r="9" fill="#ffd34e" opacity=".28"/><circle r="5.2" fill="#ffd34e" stroke="' + D + '" stroke-width="1.4"/><circle r="3" fill="none" stroke="#b8860b" stroke-width="1"/><circle cx="-1.8" cy="-1.8" r="1.4" fill="#fff6d6"/></g>'; }).join(''),
    '<g class="tip-jar-notes" fill="#e8b84b"><text class="tj-a tj-note" x="236" y="230" font-size="22">&#9834;</text><text class="tj-a tj-note" x="262" y="204" font-size="17" style="animation-delay:-1.2s">&#9835;</text></g>',
    '<rect width="600" height="380" fill="url(#tj-vig)"/>',
    '</svg>'
  ].join('');
  return { svg: svg, css: css };
}
module.exports = { build: build };
