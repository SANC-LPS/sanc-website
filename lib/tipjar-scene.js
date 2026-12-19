// The street scene inside the home page tip jar: a storefront with a hanging banner,
// a busker by the wall with his open guitar case, a few watchers, little kids dancing and
// playing blocks on the sidewalk, and trench-coated passers-by who walk past and toss coins
// into the case.
//
// build(opts) returns { svg, css } as strings. opts.logo is the URL of the mark shown
// on the banner (optional; a plain cross is drawn without it). Nothing here comes from
// site.json, so nothing needs escaping. Film grain is a CSS overlay in index.html, not
// an SVG filter, so the animation stays cheap on phones.

const P = require('./tipjar-parts.js');

const X0 = -60, X1 = 660, FLIGHT = 0.7, HOLD = 0.08;
const FEET = 332;           // y of the pedestrians' feet (near the curb)

const PEDS = [
  { n: 1, dir: 1,  D: 15, s: 1.00, coat: '#6e644c', hat: '#3a3935', toss: { first: 2.5,  land: [398, 303] } },
  { n: 2, dir: -1, D: 17, s: 0.96, coat: '#2c2b28', hat: null,      toss: { first: 7.0,  land: [412, 302] } },
  { n: 3, dir: 1,  D: 19, s: 1.04, coat: '#4a483f', hat: null,      umbrella: false },
  { n: 4, dir: -1, D: 13, s: 0.92, coat: '#4d4f3a', hat: '#1a1a18' },
  { n: 5, dir: 1,  D: 16, s: 1.00, coat: '#8a7f62', hat: null,      toss: { first: 11.5, land: [404, 304] }, delay: null }
];
const TX = { 1: 330, '-1': 482 };

function ped(p) {
  const dark = '#0d0d0b';
  const shade = '#00000022';
  return '<g transform="scale(' + p.s + ')">' +
    '<ellipse cx="0" cy="2" rx="24" ry="5" fill="#000" opacity=".4"/>' +
    '<g class="tj-a tj-legA"><rect x="-7" y="-52" width="6.5" height="48" rx="3" fill="#2b2a27" stroke="' + dark + '" stroke-width="1.2"/><rect x="-9" y="-6" width="14" height="6.5" rx="3" fill="' + dark + '"/></g>' +
    '<g class="tj-a tj-legB"><rect x="1" y="-52" width="6.5" height="48" rx="3" fill="#2b2a27" stroke="' + dark + '" stroke-width="1.2"/><rect x="-1" y="-6" width="14" height="6.5" rx="3" fill="' + dark + '"/></g>' +
    '<path d="M-15 -128Q-18 -90 -22 -44L22 -44Q18 -90 15 -128Z" fill="' + p.coat + '" stroke="' + dark + '" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M0 -128L0 -44" stroke="' + dark + '" stroke-opacity=".45" stroke-width="1.2"/>' +
    '<rect x="-19.5" y="-92" width="39" height="6" fill="#5a4a22" stroke="' + dark + '" stroke-width="1"/><rect x="-3" y="-93" width="6" height="8" rx="1" fill="#e8b84b"/>' +
    '<path d="M-10 -128L0 -108L10 -128L6 -135L-6 -135Z" fill="' + p.coat + '" stroke="' + dark + '" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M-3 -126L-14 -112M3 -126L14 -112" stroke="' + dark + '" stroke-opacity=".5" stroke-width="1.2"/>' +
    '<path d="M-4 -124L7 -120L10 -78L1 -76Z" fill="' + p.coat + '" stroke="' + dark + '" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<circle cx="0" cy="-142" r="9.5" fill="#d9c9a6" stroke="' + dark + '" stroke-width="1.5"/>' +
    (p.hat ? '<ellipse cx="0" cy="-148" rx="15.5" ry="3.8" fill="' + p.hat + '" stroke="' + dark + '" stroke-width="1.3"/><path d="M-8 -148L-7 -159Q0 -162 7 -159L8 -148Z" fill="' + p.hat + '" stroke="' + dark + '" stroke-width="1.3"/>' : '') +
    (p.umbrella ? '<path d="M-40 -170Q0 -212 40 -170Z" fill="#3a3935" stroke="#e8e0cc" stroke-opacity=".5" stroke-width="1.5"/><path d="M0 -190L0 -170M-20 -176L-10 -170M20 -176L10 -170" stroke="#e8e0cc" stroke-opacity=".4" stroke-width="1"/><path d="M0 -170L4 -122" stroke="#8c8777" stroke-width="2.2"/>' : '') +
    '</g>';
}


// The kids' mother: stands by the shop window in the background and watches them play (gentle sway).
function mom() {
  const d = '#0d0d0b', skin = '#d9c9a6', dress = '#5b3f4a', cardi = '#3e3d36';
  return '<g transform="translate(324 292) scale(.7)"><ellipse cx="0" cy="2" rx="30" ry="6" fill="#000" opacity=".4"/>' +
    '<g class="tj-a tj-sway">' +
    '<path d="M-13 -102Q-20 -60 -26 -2L26 -2Q20 -60 13 -102Z" fill="' + dress + '" stroke="' + d + '" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M-14 -104Q-17 -86 -16 -66L16 -66Q17 -86 14 -104Z" fill="' + cardi + '" stroke="' + d + '" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M0 -104L0 -66" stroke="' + d + '" stroke-opacity=".45" stroke-width="1.2"/>' +
    '<path d="M-12 -98L-19 -76L-7 -70M12 -98L19 -76L7 -70" stroke="' + skin + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<ellipse cx="-9" cy="1" rx="8" ry="3" fill="' + d + '"/><ellipse cx="9" cy="1" rx="8" ry="3" fill="' + d + '"/>' +
    '<circle cx="0" cy="-116" r="10" fill="' + skin + '" stroke="' + d + '" stroke-width="1.5"/>' +
    '<path d="M-10 -118Q0 -135 10 -118Q8 -126 0 -127Q-8 -126 -10 -118Z" fill="#2c1912" stroke="' + d + '" stroke-width="1.1"/><circle cx="0" cy="-130" r="5" fill="#2c1912" stroke="' + d + '" stroke-width="1.1"/>' +
    '<circle cx="-3.5" cy="-115" r="1.2" fill="' + d + '"/><circle cx="3.5" cy="-115" r="1.2" fill="' + d + '"/><path d="M-3 -110Q0 -107 3 -110" stroke="' + d + '" stroke-width="1.1" fill="none" stroke-linecap="round"/>' +
    '</g></g>';
}


// The once-in-a-while visitor: a skater rolls along the sidewalk, lands a 360 flip (the board flips on its long axis
// and spins a full turn at the same time), throws a pile of cash into the guitar case, and the people watching get
// cloud bubbles with a heart. The tip jar script adds class tj-skating to the <svg> a few seconds after the music
// starts (once per page visit, at a random moment); everything here runs once, then the skater is gone. Reduced
// motion hides it and the script never starts it.
//
// The trick, as fractions u of the SK_FLIP window: crouch (0-.18), pop with the tail striking and the nose rising
// (.18-.26), front foot flicks forward off the nose (.22-.5), knees tuck while the board flips and spins under the
// feet (.3-.72), legs reach for the catch (.72-.85), land and absorb (.85-.95), small wobble rolling away.
const SK_D = 6;                                   // seconds, whole event
const SK_FLIP = [28, 46];                         // % of SK_D: the whole trick, crouch to landing (about 1.1 s)
const SK_K = 0.82, SK_Y = 316;                    // rider size and lane: sized to the watchers, between them and the walkers
const CASH_FROM = [337, 235], CASH_TO = [404, 306];
const BUBBLES = [ [478, 176], [118, 198], [330, 180], [560, 158] ];   // above the busker, the man on the chair, the mother, the woman at the right edge
function skaterSvg() {
  const d = '#0d0d0b', skin = '#d9c9a6', jeans = '#2b3a55', shirt = '#8a3b2a';
  const cloud = function (x, y, k) {
    const shapes = '<circle cx="-11" cy="-12" r="9"/><circle cx="1" cy="-19" r="11.5"/><circle cx="14" cy="-12" r="9.5"/><rect x="-14" y="-14" width="30" height="12" rx="5"/>';
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><g class="tj-bub">' +
      '<g fill="' + d + '" stroke="' + d + '" stroke-width="3.2" stroke-linejoin="round">' + shapes + '<circle cx="-1" cy="2" r="3.4"/><circle cx="-4" cy="8" r="2"/></g>' +
      '<g fill="#e8e0cc">' + shapes + '<circle cx="-1" cy="2" r="3.4"/><circle cx="-4" cy="8" r="2"/></g>' +
      '<path d="M1 -8C-11 -16 -6 -27 1 -20C8 -27 13 -16 1 -8Z" fill="#d6455d" stroke="' + d + '" stroke-width="1.2" stroke-linejoin="round"/></g></g>';
  };
  // legs bend at the knee so a squash from the feet reads as bent knees
  const backLeg = '<path d="M-6 -2L-11 -22L-4 -45" stroke="' + jeans + '" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<ellipse cx="-7" cy="-1" rx="9" ry="3.6" fill="#e8e0cc" stroke="' + d + '" stroke-width="1.3"/>';
  const frontLeg = '<path d="M9 -2L13 -22L4 -45" stroke="' + jeans + '" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<ellipse cx="10" cy="-1" rx="9" ry="3.6" fill="#e8e0cc" stroke="' + d + '" stroke-width="1.3"/>';
  const torso =
    '<path d="M-12 -44L12 -44L13 -82Q0 -88 -13 -82Z" fill="' + shirt + '" stroke="' + d + '" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<path d="M-11 -78L-27 -62M11 -78L28 -90" stroke="' + shirt + '" stroke-width="6.5" stroke-linecap="round" fill="none"/>' +
    '<circle cx="-28" cy="-61" r="3.4" fill="' + skin + '"/><circle cx="29" cy="-91" r="3.4" fill="' + skin + '"/>' +
    '<circle cx="1" cy="-95" r="9.5" fill="' + skin + '" stroke="' + d + '" stroke-width="1.5"/>' +
    '<path d="M-9 -97Q-8 -108 3 -106Q11 -104 10 -96L-4 -96Z" fill="#1d3b5a" stroke="' + d + '" stroke-width="1.3" stroke-linejoin="round"/><path d="M-9 -97L-19 -95" stroke="#1d3b5a" stroke-width="3.2" stroke-linecap="round"/>' +
    '<circle cx="5" cy="-94" r="1.1" fill="' + d + '"/>';
  // deck with grip on top and a gold graphic underneath, kicked-up nose and tail, trucks, wheels
  const board =
    '<rect x="-31" y="1" width="62" height="5" rx="2.5" fill="#c9a24a" stroke="' + d + '" stroke-width="1.3"/>' +
    '<rect x="-29" y="1" width="58" height="2" fill="#1a1a18"/>' +
    '<path d="M-31 3Q-36 0 -37 -3M31 3Q36 0 37 -3" stroke="' + d + '" stroke-width="2.4" stroke-linecap="round" fill="none"/>' +
    '<rect x="-20" y="6" width="8" height="3" fill="#8c8777"/><rect x="12" y="6" width="8" height="3" fill="#8c8777"/>' +
    '<circle cx="-16" cy="11" r="4.4" fill="#e8e0cc" stroke="' + d + '" stroke-width="1.2"/><circle cx="16" cy="11" r="4.4" fill="#e8e0cc" stroke="' + d + '" stroke-width="1.2"/>';
  const cash = '<g class="tj-cash"><rect x="-10" y="-5" width="20" height="11" rx="1.2" fill="#4f8a4a" stroke="' + d + '" stroke-width="1.2"/><rect x="-9" y="-9" width="18" height="10" rx="1.2" fill="#6fae66" stroke="' + d + '" stroke-width="1.2" transform="rotate(-7)"/>' +
    '<rect x="-8" y="-12" width="16" height="9" rx="1.2" fill="#8fd08a" stroke="' + d + '" stroke-width="1.2" transform="rotate(6)"/><rect x="-2.5" y="-12" width="5" height="19" fill="#e8e0cc" opacity=".85"/></g>';
  const rider = '<g class="tj-skr"><g class="tj-skl"><g class="tj-skbl">' + backLeg + '</g><g class="tj-skfl">' + frontLeg + '</g></g><g class="tj-skt">' + torso + '</g></g>';
  return '<g class="tj-skater"><g transform="translate(0 ' + SK_Y + ')"><g class="tj-skwrap"><g transform="scale(' + SK_K + ')">' +
    '<g class="tj-sksh"><ellipse cx="0" cy="16" rx="34" ry="4.5" fill="#000" opacity=".45"/></g>' +
    '<g class="tj-skj"><g class="tj-sko"><g class="tj-skp"><g class="tj-skb">' + board + '</g></g></g>' + rider + '</g></g></g></g></g>' +
    cash + BUBBLES.map(function (b, i) { return cloud(b[0], b[1], i === 3 ? .8 : 1); }).join('');
}

// Trick curves, each a function of u (0..1 across SK_FLIP). Sampled into keyframes below so the motion is smooth
// without per-keyframe timing functions.
const ease = function (a, b, u) { if (u <= a) return 0; if (u >= b) return 1; const v = (u - a) / (b - a); return v * v * (3 - 2 * v); };
const lerp = function (pts, u) {           // pts: [[u, value], ...] eased between neighbours
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * ease(pts[i - 1][0], pts[i][0], u);
  return pts[pts.length - 1][1];
};
const SK = {
  jump: function (u) { if (u <= 0.2 || u >= 0.86) return 0; const v = (u - 0.2) / 0.66; return -52 * 4 * v * (1 - v); },
  legs: function (u) { return lerp([[0, 1], [0.17, 0.76], [0.25, 1.02], [0.34, 0.66], [0.6, 0.64], [0.8, 0.96], [0.86, 1], [0.92, 0.74], [1, 1]], u); },
  lean: function (u) { return lerp([[0, 0], [0.17, 6], [0.27, -7], [0.55, -4], [0.84, 2], [0.92, 5], [1, 0]], u); },
  kick: function (u) { return lerp([[0, 0], [0.22, 0], [0.32, -30], [0.5, -4], [0.62, 0]], u); },
  pop: function (u) { return lerp([[0, 0], [0.17, 0], [0.21, -24], [0.3, -6], [0.36, 0]], u); },
  flip: function (u) { return 360 * ease(0.3, 0.72, u); },   // degrees around the long axis
  spin: function (u) { return 360 * ease(0.32, 0.72, u); },  // degrees around the vertical axis (the "360" part)
  drop: function (u) { return 9 * Math.sin(Math.PI * ease(0.3, 0.72, u)); },
  wob: function (u) { return lerp([[0, 0], [0.86, 0], [0.9, 4], [0.95, -2.5], [1, 0]], u); }
};
function skaterCss() {
  const pct = function (v) { return +v.toFixed(2) + '%'; };
  const r = function (v) { return +v.toFixed(3); };
  const J0 = SK_FLIP[0], J1 = SK_FLIP[1], N = 40;
  const frames = function (name, css) {
    const f = ['0%,' + pct(J0) + '{transform:' + css(0) + '}'];
    for (let i = 1; i < N; i++) f.push(pct(J0 + (J1 - J0) * i / N) + '{transform:' + css(i / N) + '}');
    f.push(pct(J1) + ',100%{transform:' + css(1) + '}');
    return '@keyframes ' + name + '{' + f.join('') + '}';
  };
  const cashFrames = (function () {
    const a = 52, b = 62, f = ['0%,' + pct(a) + '{opacity:0;transform:translate(' + CASH_FROM[0] + 'px,' + CASH_FROM[1] + 'px) rotate(0)}'];
    [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(function (u) {
      const x = CASH_FROM[0] + (CASH_TO[0] - CASH_FROM[0]) * u, y = CASH_FROM[1] + (CASH_TO[1] - CASH_FROM[1]) * u - 70 * 4 * u * (1 - u);
      f.push(pct(a + (b - a) * u) + '{opacity:1;transform:translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + Math.round(u * 540) + 'deg)}');
    });
    f.push('92%{opacity:1;transform:translate(' + CASH_TO[0] + 'px,' + CASH_TO[1] + 'px) rotate(540deg)}', '98%,100%{opacity:0;transform:translate(' + CASH_TO[0] + 'px,' + CASH_TO[1] + 'px) rotate(540deg)}');
    return '@keyframes tj-cashfly{' + f.join('') + '}';
  })();
  const LEG = 43;                                  // feet (y -2) to hips (y -45)
  const anim = function (cls, name) { return '#tip-jar svg.tj-skating .' + cls + '{animation:' + name + ' ' + SK_D + 's linear forwards}'; };
  return [
    '#tip-jar .tj-skater,#tip-jar .tj-cash,#tip-jar .tj-bub{opacity:0}',
    '@keyframes tj-skx{0%{opacity:1;transform:translateX(-90px)}99%{opacity:1}100%{opacity:0;transform:translateX(690px)}}',
    frames('tj-skj', function (u) { return 'translateY(' + r(SK.jump(u)) + 'px)'; }),
    frames('tj-skl', function (u) { return 'scaleY(' + r(SK.legs(u)) + ')'; }),
    frames('tj-skt', function (u) { return 'translateY(' + r((1 - SK.legs(u)) * LEG) + 'px) rotate(' + r(SK.lean(u)) + 'deg)'; }),
    frames('tj-skfl', function (u) { return 'rotate(' + r(SK.kick(u)) + 'deg)'; }),
    frames('tj-skp', function (u) { return 'rotate(' + r(SK.pop(u)) + 'deg)'; }),
    frames('tj-sko', function (u) { return 'translateY(' + r(SK.drop(u)) + 'px)'; }),
    frames('tj-skb', function (u) {
      const sy = Math.cos(SK.flip(u) * Math.PI / 180), sx = Math.cos(SK.spin(u) * Math.PI / 180);
      const sxs = (sx < 0 ? -1 : 1) * Math.max(Math.abs(sx), 0.12);           // never a zero-width board
      return 'scale(' + r(sxs) + ',' + r(sy) + ') rotate(' + r(6 * Math.sin(SK.flip(u) * Math.PI / 180)) + 'deg)';
    }),
    frames('tj-skr', function (u) { return 'rotate(' + r(SK.wob(u)) + 'deg)'; }),
    frames('tj-sksh', function (u) { const k = 1 + SK.jump(u) / 52 * 0.45; return 'scale(' + r(k) + ',' + r(k) + ')'; }),
    cashFrames,
    '@keyframes tj-bub{0%,57%{opacity:0;transform:translateY(0) scale(.3)}62%{opacity:1;transform:translateY(-4px) scale(1.12)}66%{opacity:1;transform:translateY(-6px) scale(1)}92%{opacity:1;transform:translateY(-22px) scale(1)}100%{opacity:0;transform:translateY(-26px) scale(1)}}',
    '#tip-jar .tj-skwrap{transform-box:view-box}',
    '#tip-jar .tj-skj,#tip-jar .tj-sko,#tip-jar .tj-skr,#tip-jar .tj-skl,#tip-jar .tj-skt,#tip-jar .tj-skfl,#tip-jar .tj-skp,#tip-jar .tj-skb,#tip-jar .tj-sksh{transform-box:view-box}',
    '#tip-jar .tj-skr,#tip-jar .tj-skl{transform-origin:0 -2px}',
    '#tip-jar .tj-skt{transform-origin:0 -45px}',
    '#tip-jar .tj-skfl{transform-origin:4px -45px}',
    '#tip-jar .tj-skp{transform-origin:-31px 6px}',
    '#tip-jar .tj-skb{transform-origin:0 6px}',
    '#tip-jar .tj-sksh{transform-origin:0 16px}',
    '#tip-jar svg.tj-skating .tj-skater{opacity:1}',
    anim('tj-skwrap', 'tj-skx'),
    ['tj-skj', 'tj-skl', 'tj-skt', 'tj-skfl', 'tj-skp', 'tj-sko', 'tj-skb', 'tj-skr', 'tj-sksh'].map(function (c) { return anim(c, c); }).join('\n'),
    '#tip-jar svg.tj-skating .tj-cash{animation:tj-cashfly ' + SK_D + 's linear forwards}',
    '#tip-jar .tj-bub{transform-box:fill-box;transform-origin:50% 100%}',
    '#tip-jar svg.tj-skating .tj-bub{animation:tj-bub ' + SK_D + 's ease-out forwards}',
    '@media (prefers-reduced-motion:reduce){#tip-jar .tj-skater,#tip-jar .tj-cash,#tip-jar .tj-bub{display:none}}'
  ].join('\n');
}

function build(opts) {
  opts = opts || {};
  const walkers = PEDS.map(function (p, i) {
    const T = p.toss ? (p.dir === 1 ? (TX[1] - X0) : (X1 - TX[-1])) / (X1 - X0) * p.D : 0;
    p.T = T;
    p.delay = p.toss ? (((T - p.toss.first) % p.D) + p.D) % p.D : (i * 3.7) % p.D;
    return p;
  });
  const pc = function (p, t) { return (t / p.D * 100).toFixed(3) + '%'; };
  const coinFrames = function (p) {
    const hx = (p.dir === 1 ? TX[1] + 12 : TX[-1] - 12), hy = FEET - 72 * p.s;
    const x1 = p.toss.land[0], y1 = p.toss.land[1];
    const f = ['0%{opacity:0}', pc(p, p.T - 0.02) + '{opacity:0;transform:translate(' + hx + 'px,' + hy.toFixed(1) + 'px)}'];
    [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(function (u) {
      const x = hx + (x1 - hx) * u, y = hy + (y1 - hy) * u - 62 * 4 * u * (1 - u);
      f.push(pc(p, p.T + FLIGHT * u) + '{opacity:1;transform:translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)}');
    });
    f.push(pc(p, p.T + FLIGHT + HOLD) + '{opacity:1;transform:translate(' + x1 + 'px,' + y1 + 'px)}');
    f.push(pc(p, p.T + FLIGHT + HOLD + 0.15) + '{opacity:0}', '100%{opacity:0}');
    return '@keyframes tj-c' + p.n + '{' + f.join('') + '}';
  };
  const css = [
    '#tip-jar .tj-walker,#tip-jar .tj-coin{opacity:0}',
    '#tip-jar.played .tj-walker{opacity:1}',
    '@keyframes tj-walkR{from{transform:translateX(' + X0 + 'px)}to{transform:translateX(' + X1 + 'px)}}',
    '@keyframes tj-walkL{from{transform:translateX(' + X1 + 'px)}to{transform:translateX(' + X0 + 'px)}}',
    '@keyframes tj-leg{0%,100%{transform:rotate(-22deg)}50%{transform:rotate(22deg)}}',
    '@keyframes tj-strum{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(9deg)}}',
    '@keyframes tj-tap{0%,100%{transform:rotate(0)}50%{transform:rotate(-6deg)}}',
    '@keyframes tj-bob{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}',
    '@keyframes tj-sway{0%,100%{transform:skewX(-1.2deg)}50%{transform:skewX(1.2deg)}}',
    '@keyframes tj-note{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}',
    walkers.map(function (p) {
      return (p.toss ? coinFrames(p) : '') +
        '#tip-jar .tj-w' + p.n + '{animation:' + (p.dir === 1 ? 'tj-walkR' : 'tj-walkL') + ' ' + p.D + 's linear -' + p.delay.toFixed(2) + 's infinite}' +
        (p.toss ? '#tip-jar .tj-c' + p.n + '{animation:tj-c' + p.n + ' ' + p.D + 's linear -' + p.delay.toFixed(2) + 's infinite}' : '');
    }).join(''),
    '#tip-jar .tj-legA{transform-box:fill-box;transform-origin:50% 0;animation:tj-leg .9s ease-in-out infinite}',
    '#tip-jar .tj-legB{transform-box:fill-box;transform-origin:50% 0;animation:tj-leg .9s ease-in-out -.45s infinite}',
    '#tip-jar .tj-strum{transform-box:fill-box;transform-origin:50% 0;animation:tj-strum .5s ease-in-out infinite}',
    '#tip-jar .tj-standlegs{opacity:0}',
    '#tip-jar .tj-tap{transform-box:fill-box;transform-origin:0 0;animation:tj-tap .7s ease-in-out infinite}',
    '#tip-jar .tj-head{transform-box:fill-box;transform-origin:50% 100%;animation:tj-bob 1.4s ease-in-out infinite}',
    '#tip-jar .tj-sway{transform-box:fill-box;transform-origin:50% 0;animation:tj-sway 4s ease-in-out infinite}',
    '#tip-jar .tj-note{animation:tj-note 2.4s ease-in-out infinite}',
    P.KIDS_CSS,
    skaterCss(),
    '#tip-jar .tj-a{animation-play-state:paused}',
    '#tip-jar.playing .tj-a{animation-play-state:running}',
    '@media (prefers-reduced-motion:reduce){#tip-jar .tj-a{animation:none!important}#tip-jar .tj-walker,#tip-jar .tj-coin{display:none}}'
  ].join('\n');

  const dark = '#0d0d0b', cream = '#e8e0cc';
  const bodyShapes = '<ellipse cx="0" cy="-20" rx="38" ry="32"/><ellipse cx="0" cy="-68" rx="27" ry="25"/><rect x="-24" y="-62" width="48" height="26"/>';
  const look = ['emo', 'skater', 'metal'].indexOf(opts.look) >= 0 ? opts.look : 'punk';
  const busker = P.performer(look);

  const sh = function (s) {
    return '<ellipse cx="0" cy="26" rx="' + 74 * s + '" ry="' + 62 * s + '"/><ellipse cx="0" cy="-66" rx="' + 52 * s + '" ry="' + 48 * s + '"/>' +
      '<rect x="' + -44 * s + '" y="-60" width="' + 88 * s + '" height="70"/><rect x="' + -17 * s + '" y="-190" width="' + 34 * s + '" height="100" rx="14"/>';
  };
  const caseT = function (cx, cy, k, sc) { return 'translate(' + cx + ' ' + cy + ') scale(1 ' + k + ') rotate(-90) scale(' + sc + ')'; };
  const guitarCase = [
    // lid, standing open behind the base
    '<g transform="translate(347 281) skewX(-8) scale(1 .5) rotate(-90) scale(.62)"><g fill="' + cream + '" stroke="' + cream + '" stroke-width="7" stroke-linejoin="round">' + sh(1) + '</g>',
    '<g fill="#1a1a18">' + sh(0.97) + '</g><g fill="#2a2a26">' + sh(0.86) + '</g>',
    '<g fill="none" stroke="' + cream + '" stroke-opacity=".45" stroke-width="2" stroke-dasharray="7 7">' + sh(0.92) + '</g></g>',

    '<g transform="' + caseT(345, 329, 0.5, 0.62) + '"><g fill="#0d0d0b" stroke="' + cream + '" stroke-width="6" stroke-linejoin="round">' + sh(1) + '</g></g>',
    '<g transform="' + caseT(345, 325.5, 0.5, 0.62) + '"><g fill="#17120f" stroke="' + cream + '" stroke-opacity=".6" stroke-width="5" stroke-linejoin="round">' + sh(1) + '</g></g>',
    '<g fill="#e8b84b"><rect x="318" y="327" width="9" height="5" rx="1" transform="rotate(-3 318 327)"/></g><rect x="396" y="326" width="10" height="6" fill="#e8e0cc" stroke="#0d0d0b" stroke-width=".8" transform="rotate(4 396 326)"/><circle cx="302" cy="326" r="3.6" fill="#e8e0cc" stroke="#0d0d0b" stroke-width=".8"/>',
    // base, lying on the sidewalk
    '<g transform="' + caseT(345, 322, 0.5, 0.62) + '"><g fill="' + cream + '" stroke="' + cream + '" stroke-width="6" stroke-linejoin="round">' + sh(1) + '</g>',
    '<g fill="#1a1a18">' + sh(0.96) + '</g><g fill="#4a2a1c">' + sh(0.88) + '</g><g fill="#2c1912">' + sh(0.74) + '</g></g>',
    '<rect x="326" y="326" width="13" height="5" rx="1.5" fill="' + cream + '" stroke="' + dark + '"/><rect x="372" y="326" width="13" height="5" rx="1.5" fill="' + cream + '" stroke="' + dark + '"/>',
  ].join('');

  const awning = (function () {
    let s = '';
    for (let i = 0; i < 12; i++) {
      const x = i * 50, c = i % 2 ? '#1c1c1a' : '#6d4e14';
      s += '<rect x="' + x + '" y="62" width="50" height="38" fill="' + c + '"/><circle cx="' + (x + 25) + '" cy="100" r="25" fill="' + c + '"/>';
    }
    return '<g stroke="' + dark + '" stroke-width="1.5">' + s + '</g><rect y="56" width="600" height="8" fill="#0d0d0b"/>';
  })();
  const slabs = (function () {
    let s = '';
    for (let x = -60; x <= 660; x += 70) s += 'M' + x + ' 255L' + (300 + (x - 300) * 1.25) + ' 333';
    return '<path d="' + s + '" stroke="#2e2d2a" stroke-width="1.5" fill="none"/>';
  })();

  const svg = [
    '<svg viewBox="0 0 600 380" width="600" height="380" focusable="false" aria-hidden="true">',
    '<defs><pattern id="tj-brick" width="80" height="76" patternUnits="userSpaceOnUse"><path d="M0 0H80M0 38H80M0 0V38M40 38V76" stroke="#1d1d1a" stroke-width="2" fill="none"/></pattern>',
    '<linearGradient id="tj-stain" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient><radialGradient id="tj-vig" cx=".5" cy=".5" r=".75"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></radialGradient><radialGradient id="tj-lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#e8b84b" stop-opacity=".42"/><stop offset="1" stop-color="#e8b84b" stop-opacity="0"/></radialGradient><linearGradient id="tj-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2f18"/><stop offset="1" stop-color="#14130f"/></linearGradient></defs>',
    '<rect width="600" height="380" fill="#0d0d0b"/>',
    '<rect y="40" width="600" height="216" fill="#151513"/><rect y="40" width="600" height="216" fill="url(#tj-brick)"/>',

    '<rect y="40" width="600" height="216" fill="url(#tj-stain)"/>',
    '<g opacity=".55"><path d="M452 70l22 6-4 40-20-4z" fill="#3b372c"/><path d="M486 82l30 4-2 34-28-3z" fill="#2c3a3a"/><path d="M418 100l16 3-2 22-15-3z" fill="#4a3a2a"/></g>',
    '<path d="M538 150q10-22 20-4t18-6M540 176q14 8 26-6" stroke="#e8b84b" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/>',
    '<g stroke="#0d0d0b" stroke-opacity=".6" stroke-width="1.2" fill="none"><path d="M36 130l60 40M300 112l50 60M120 244l-20-60"/></g>',
    // shop window and door
    '<rect x="36" y="112" width="360" height="132" fill="url(#tj-glass)" stroke="' + cream + '" stroke-width="3"/>',
    '<path d="M156 112V244M276 112V244" stroke="' + cream + '" stroke-opacity=".7" stroke-width="2"/>',
    '<path d="M48 188H384" stroke="#a8771f" stroke-opacity=".6" stroke-width="2"/>',
    '<g fill="#a8771f" opacity=".55"><rect x="60" y="160" width="10" height="28"/><rect x="74" y="168" width="10" height="20"/><rect x="88" y="156" width="10" height="32"/><rect x="190" y="166" width="12" height="22"/><rect x="206" y="158" width="12" height="30"/><rect x="310" y="162" width="10" height="26"/><rect x="324" y="170" width="10" height="18"/></g>',
    '<g transform="translate(0 25)"><g class="tj-a tj-sway"><path d="M92 104Q106 110 120 104T148 104T176 104T204 104T232 104T260 104L260 170Q246 177 232 170T204 170T176 170T148 170T120 170T92 170Z" fill="' + (opts.paper || '#e8e0cc') + '" stroke="#0d0d0b" stroke-width="1.4"/><path d="M92 104Q106 110 120 104T148 104T176 104T204 104T232 104T260 104" fill="none" stroke="#0d0d0b" stroke-opacity=".5" stroke-width="4"/>' + (opts.logo ? '<image href="' + opts.logo + '" x="98" y="113" width="40" height="52" preserveAspectRatio="xMidYMid meet"/>' : '<path d="M118 114v46M106 130h24" stroke="#0d0d0b" stroke-width="6" stroke-linecap="round"/>') + '<text x="200" y="141" text-anchor="middle" font-family="Bebas Neue,Impact,sans-serif" font-size="22" textLength="100" lengthAdjust="spacingAndGlyphs" fill="#0d0d0b">SECOND ADAM</text><text x="200" y="158" text-anchor="middle" font-family="Bebas Neue,Impact,sans-serif" font-size="11" textLength="100" lengthAdjust="spacingAndGlyphs" fill="#0d0d0b">&amp; THE NEW CREATIONS</text></g></g>',
    '<ellipse cx="216" cy="244" rx="190" ry="14" fill="#e8b84b" opacity=".10"/>',
    '<rect x="428" y="112" width="92" height="144" fill="#1a1a18" stroke="' + cream + '" stroke-width="3"/>',
    '<rect x="440" y="124" width="68" height="84" fill="url(#tj-glass)" stroke="' + cream + '" stroke-opacity=".6" stroke-width="2"/><circle cx="444" cy="226" r="3.5" fill="#e8b84b"/>',
    awning,
    // sidewalk, curb, street
    '<rect y="255" width="600" height="78" fill="#232320"/>' + slabs,
    '<ellipse cx="216" cy="290" rx="230" ry="26" fill="#e8b84b" opacity=".08"/>',
    '<rect y="333" width="600" height="12" fill="#3a3935"/><line x1="0" y1="333" x2="600" y2="333" stroke="' + cream + '" stroke-opacity=".3" stroke-width="2"/>',
    '<rect y="345" width="600" height="35" fill="#111110"/><path d="M0 366H600" stroke="#3a3935" stroke-width="3" stroke-dasharray="26 22"/>',
    '<ellipse cx="500" cy="290" rx="130" ry="90" fill="url(#tj-lamp)"/>',
    // busker (back), his case
    '<ellipse cx="470" cy="298" rx="36" ry="6" fill="#000" opacity=".4"/>',
    '<g transform="translate(471 298) scale(.72)">' + busker + '</g>',
    '<ellipse cx="405" cy="309" rx="56" ry="7" fill="#000" opacity=".4"/><g transform="translate(405 304) scale(.55) translate(-345 -322)">' + guitarCase + '</g>',
    (function () {
      const d = '#0d0d0b';
      const chair = '<path d="M-20 -46V-96" stroke="#6b4e1e" stroke-width="4"/><rect x="-22" y="-46" width="44" height="6" rx="2" fill="#6b4e1e" stroke="' + d + '" stroke-width="1.2"/><path d="M-16 -40L-18 0M16 -40L18 0" stroke="#6b4e1e" stroke-width="4"/>';
      const man = '<path d="M-14 -108Q-18 -80 -18 -46L18 -46Q14 -80 12 -108Z" fill="#3e3d36" stroke="' + d + '" stroke-width="1.5" stroke-linejoin="round"/><path d="M-9 -108L0 -92L9 -108Z" fill="#3e3d36" stroke="' + d + '" stroke-width="1.2"/><rect x="-6" y="-66" width="44" height="12" rx="5" fill="#2b2a27" stroke="' + d + '" stroke-width="1.2"/><rect x="30" y="-60" width="12" height="52" rx="5" fill="#2b2a27" stroke="' + d + '" stroke-width="1.2"/><rect x="28" y="-10" width="20" height="9" rx="4" fill="' + d + '"/><circle cx="2" cy="-121" r="9" fill="#d9c9a6" stroke="' + d + '" stroke-width="1.4"/><ellipse cx="2" cy="-127" rx="14" ry="3.5" fill="#1a1a18" stroke="' + d + '" stroke-width="1.2"/><path d="M-5 -127L-4 -137Q2 -140 8 -137L9 -127Z" fill="#1a1a18"/><path d="M10 -96Q26 -86 30 -70" stroke="#3e3d36" stroke-width="8" fill="none" stroke-linecap="round"/>';
      return '<g transform="translate(112 296) scale(.62)"><ellipse cx="14" cy="2" rx="38" ry="6" fill="#000" opacity=".4"/>' + chair + man + '</g>';
    })(),
    '<g transform="translate(566 288)"><g transform="scale(-.72 .72)">' + ped({ s: 1, coat: '#5b5545', hat: null }).replace(/ class="tj-a tj-leg[AB]"/g, '') + '</g></g>',
    mom() +
    P.kidBlocks({ x: 172, y: 304, s: .95, top: '#8a4a1c', skirt: true, hair: '#2c1912', delay: 0, period: 4.6 }) + P.kidBlocks({ x: 280, y: 304, s: .95, flip: true, noBlocks: true, top: '#3a6ea5', hair: '#6b4e1e', delay: 2.1, period: 5.4 }) +
    P.kidBlocks({ x: 22, y: 324, s: 1.16, top: '#5a7a4a', hair: '#1a1a18', delay: 0 }),
    // pedestrians (front)
    walkers.map(function (p) {
      return '<g transform="translate(0 ' + FEET + ')"><g class="tj-walker tj-a tj-w' + p.n + '"><g transform="' + (p.dir === 1 ? '' : 'scale(-1 1)') + '">' + ped(p) + '</g></g></g>';
    }).join(''),
    walkers.filter(function (p) { return p.toss; }).map(function (p) {
      return '<g class="tj-coin tj-a tj-c' + p.n + '"><circle r="9" fill="#ffd34e" opacity=".28"/><circle r="5.2" fill="#ffd34e" stroke="' + dark + '" stroke-width="1.4"/><circle r="3" fill="none" stroke="#b8860b" stroke-width="1"/><circle cx="-1.8" cy="-1.8" r="1.4" fill="#fff6d6"/></g>';
    }).join(''),
    skaterSvg(),
    '<g class="tip-jar-notes" fill="#e8b84b"><text class="tj-a tj-note" x="395" y="214" font-size="22">&#9834;</text><text class="tj-a tj-note" x="420" y="188" font-size="17" style="animation-delay:-1.2s">&#9835;</text></g>',
    '<rect width="600" height="380" fill="url(#tj-vig)"/>',
    '</svg>'
  ].join('');
  return { svg: svg, css: css, peds: walkers };
}
module.exports = { build: build };
