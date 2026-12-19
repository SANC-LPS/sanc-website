// The coffee shop tip-jar scene: a gritty room, the artist on a small riser, patrons who get up and toss a coin
// into the bucket by his stool, a barista, and little kids dancing and playing.
//
// build(opts) returns { svg, css }. opts.logo is the banner mark URL (optional); opts.look is the performer
// (punk, emo, skater or metal; default punk). Nothing here comes from site.json text, so nothing needs escaping.

const P = require('./tipjar-parts.js');
const D = P.D, CREAM = P.CREAM, GOLD = P.GOLD, PERIOD = P.PERIOD;
const seated = P.seated, tableMug = P.tableMug, walker = P.walker, performer = P.performer, banner = P.banner, motion = P.motion;

// Two patrons get up, walk to the bucket beside the performer's stool, toss a coin, and go back.
const BUCKET = [262, 330];           // base centre of the pail on the floor
// Uneven gaps on purpose, so the visits do not feel like a metronome.
const WALKS = [
  { n: 1, seat: [136, 360], spot: [222, 340], face: 1, coat: '#4a483f', hair: 'M-9 -150Q0 -162 9 -150L8 -146Q0 -152 -8 -146Z', hairc: '#2c1912',
    ev: [{ t0: 2.0, arrive: 4.0, toss: 4.6, leave: 5.6, end: 7.4 }, { t0: 17.5, arrive: 19.3, toss: 20.1, leave: 20.9, end: 22.7 }, { t0: 30.0, arrive: 32.2, toss: 33.0, leave: 34.4, end: 36.6 }] },
  { n: 2, seat: [478, 364], spot: [304, 366], face: -1, coat: '#6e644c', hair: 'M-9 -150Q0 -163 9 -150L8 -146Q0 -153 -8 -146Z', hairc: '#1a1a18', band: true,
    ev: [{ t0: 10.0, arrive: 11.9, toss: 12.7, leave: 13.9, end: 15.8 }, { t0: 24.0, arrive: 25.7, toss: 26.3, leave: 27.1, end: 28.8 }, { t0: 37.0, arrive: 38.4, toss: 38.9, leave: 39.3, end: 39.9 }] }
];

function build(opts) {
  opts = opts || {};
  const look = ['emo', 'skater', 'metal'].indexOf(opts.look) >= 0 ? opts.look : 'punk';

  const css = [
    '#tip-jar .tj-coin{opacity:0}',
    '@keyframes tj-strum{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}',
    '@keyframes tj-tap{0%,100%{transform:rotate(0)}50%{transform:rotate(-5deg)}}',
    '@keyframes tj-bob{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}',
    '@keyframes tj-sway{0%,100%{transform:skewX(-1.2deg)}50%{transform:skewX(1.2deg)}}',
    '@keyframes tj-lamp{0%,100%{transform:rotate(-1.5deg)}50%{transform:rotate(1.5deg)}}',
    '@keyframes tj-steam{0%{opacity:0;transform:translateY(4px)}40%{opacity:.8}100%{opacity:0;transform:translateY(-10px)}}',
    '@keyframes tj-sip{0%,60%,100%{transform:translate(0,0)}70%,85%{transform:translate(-8px,-14px)}}',
    '@keyframes tj-note{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}',
    motion(WALKS, BUCKET),
    P.KIDS_CSS,
    P.CHANGE_CSS,
    '#tip-jar .tj-strum{transform-box:fill-box;transform-origin:50% 0;animation:tj-strum .5s ease-in-out infinite}',
    '#tip-jar .tj-tap{transform-box:fill-box;transform-origin:0 0;animation:tj-tap .7s ease-in-out infinite}',
    '#tip-jar .tj-head{transform-box:fill-box;transform-origin:50% 100%;animation:tj-bob 1.4s ease-in-out infinite}',
    '#tip-jar .tj-sway{transform-box:fill-box;transform-origin:50% 0;animation:tj-sway 4s ease-in-out infinite}',
    '#tip-jar .tj-lampg{transform-box:fill-box;transform-origin:50% 0;animation:tj-lamp 5s ease-in-out infinite}',
    '#tip-jar .tj-steam{animation:tj-steam 2.4s ease-in-out infinite}',
    '#tip-jar .tj-sip{transform-box:fill-box;animation:tj-sip 7s ease-in-out infinite}',
    '#tip-jar .tj-note{animation:tj-note 2.4s ease-in-out infinite}',
    '#tip-jar .tj-a{animation-play-state:paused}',
    '#tip-jar.playing .tj-a{animation-play-state:running}',
    '@media (prefers-reduced-motion:reduce){#tip-jar .tj-a{animation:none!important}#tip-jar .tj-coin{display:none}}'
  ].join('\n');

  const planks = (function () {
    let s = '';
    for (let y = 268; y <= 380; y += 16) s += 'M0 ' + y + 'H600';
    for (let x = -40; x <= 640; x += 60) s += 'M' + x + ' 252L' + (300 + (x - 300) * 1.5) + ' 380';
    return '<path d="' + s + '" stroke="#1a130c" stroke-width="1.4" fill="none"/>';
  })();
  const lamp = function (x, len) {
    return '<g class="tj-a tj-lampg"><path d="M' + x + ' 0V' + len + '" stroke="#3a3935" stroke-width="2"/><path d="M' + (x - 16) + ' ' + (len + 14) + 'Q' + x + ' ' + (len - 8) + ' ' + (x + 16) + ' ' + (len + 14) + 'Z" fill="#2a2a26" stroke="' + D + '" stroke-width="1.3"/><ellipse cx="' + x + '" cy="' + (len + 15) + '" rx="8" ry="3" fill="#ffd34e"/></g>';
  };
  const barista = '<g transform="translate(540 232)">' +
    '<path d="M-14 -62Q-17 -30 -16 0L16 0Q16 -30 12 -62Z" fill="#3e3d36" stroke="' + D + '" stroke-width="1.5"/><path d="M-12 -52H12L14 0H-14Z" fill="#e8e0cc" stroke="' + D + '" stroke-width="1.3"/><path d="M-5 -62L0 -52L5 -62" stroke="' + D + '" stroke-width="1.2" fill="none"/>' +
    '<circle cx="0" cy="-74" r="10.5" fill="#d9c9a6" stroke="' + D + '" stroke-width="1.5"/><path d="M-11 -76Q-10 -88 0 -87Q10 -88 11 -76L7 -78Q0 -82 -7 -78Z" fill="#2c1912" stroke="' + D + '" stroke-width="1"/><circle cx="-3.5" cy="-74" r="1.2" fill="' + D + '"/><circle cx="3.5" cy="-74" r="1.2" fill="' + D + '"/></g>';
  const svg = [
    '<svg viewBox="0 0 600 380" width="600" height="380" focusable="false" aria-hidden="true">',
    '<defs><pattern id="tj-brick" width="80" height="76" patternUnits="userSpaceOnUse"><path d="M0 0H80M0 38H80M0 0V38M40 38V76" stroke="#241f19" stroke-width="2" fill="none"/></pattern>',
    '<radialGradient id="tj-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd34e" stop-opacity=".30"/><stop offset="1" stop-color="#ffd34e" stop-opacity="0"/></radialGradient>',
    '<radialGradient id="tj-vig" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient></defs>',
    '<rect width="600" height="380" fill="#0d0d0b"/>',
    '<rect width="600" height="254" fill="#1a1612"/><rect width="600" height="254" fill="url(#tj-brick)"/>',
    // floor
    '<rect y="252" width="600" height="128" fill="#2a1f16"/>' + planks,
    // window on the left: night street
    '<rect x="26" y="78" width="120" height="120" fill="#0f1416" stroke="' + CREAM + '" stroke-width="3"/><path d="M86 78V198M26 138H146" stroke="' + CREAM + '" stroke-opacity=".6" stroke-width="2"/>',
    '<g fill="#e8b84b" opacity=".35"><circle cx="48" cy="170" r="3"/><circle cx="120" cy="160" r="2.5"/><rect x="104" y="92" width="22" height="3"/></g>',
    '<text x="86" y="62" text-anchor="middle" font-family="Bebas Neue,Impact,sans-serif" font-size="22" letter-spacing="6" fill="' + GOLD + '" opacity=".85">COFFEE</text>',
    // chalkboard menu on the right (scribbles only)
    '<rect x="446" y="68" width="110" height="78" fill="#161a17" stroke="#6b4e1e" stroke-width="4"/><g stroke="' + CREAM + '" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"><path d="M458 86H520M458 100H540M458 114H510M458 128H532"/></g>',
    // banner on the back wall behind the performer
    '<path d="M196 14H404" stroke="#6b4e1e" stroke-width="4"/><g transform="translate(300 14) scale(1.2)">' + banner(opts.logo, opts.paper) + '</g>',
    // light pools, counter, barista
    '<ellipse cx="300" cy="300" rx="190" ry="60" fill="url(#tj-glow)"/><ellipse cx="140" cy="130" rx="90" ry="70" fill="url(#tj-glow)" opacity=".5"/><ellipse cx="500" cy="150" rx="100" ry="70" fill="url(#tj-glow)" opacity=".6"/>',
    barista,
    '<rect x="452" y="232" width="148" height="48" fill="#3a2a1a" stroke="' + D + '" stroke-width="1.6"/><rect x="448" y="226" width="152" height="8" fill="#6b4e1e" stroke="' + D + '" stroke-width="1.4"/>',
    '<rect x="462" y="200" width="46" height="26" rx="3" fill="#8c8777" stroke="' + D + '" stroke-width="1.5"/><rect x="468" y="192" width="34" height="10" rx="2" fill="#6f6b5d" stroke="' + D + '" stroke-width="1.3"/><circle cx="485" cy="214" r="5" fill="' + D + '"/><path class="tj-a tj-steam" d="M476 188q-4-8 0-14t0-10" stroke="' + CREAM + '" stroke-opacity=".5" stroke-width="2" fill="none" stroke-linecap="round"/>',
    '<rect x="516" y="206" width="20" height="20" rx="3" fill="#e8e0cc" fill-opacity=".18" stroke="' + CREAM + '" stroke-opacity=".7" stroke-width="1.3"/><g fill="#ffd34e"><circle cx="522" cy="222" r="3"/><circle cx="529" cy="221" r="3"/><circle cx="525" cy="217" r="3"/></g>',
    // back patron standing by the window, sipping
    '<g transform="translate(96 262) scale(.72)"><ellipse cx="0" cy="2" rx="22" ry="5" fill="#000" opacity=".45"/><rect x="-7" y="-52" width="6.5" height="48" rx="3" fill="#2b2a27" stroke="' + D + '" stroke-width="1.2"/><rect x="1" y="-52" width="6.5" height="48" rx="3" fill="#2b2a27" stroke="' + D + '" stroke-width="1.2"/><path d="M-15 -128Q-18 -90 -22 -44L22 -44Q18 -90 15 -128Z" fill="#6e644c" stroke="' + D + '" stroke-width="1.6"/><circle cx="0" cy="-142" r="9.5" fill="#d9c9a6" stroke="' + D + '" stroke-width="1.5"/><path d="M-10 -146Q0 -158 10 -146Z" fill="#1a1a18"/><g class="tj-a tj-sip"><path d="M10 -120L22 -96L14 -112" stroke="#6e644c" stroke-width="7" stroke-linecap="round" fill="none"/><rect x="14" y="-122" width="10" height="11" rx="2" fill="' + CREAM + '" stroke="' + D + '" stroke-width="1.1"/></g></g>',
    // stage riser and performer
    '<rect x="196" y="286" width="208" height="16" fill="#3a2a1a" stroke="' + D + '" stroke-width="1.5"/><path d="M196 286H404L392 272H208Z" fill="#4a3522" stroke="' + D + '" stroke-width="1.5"/>',
    '<g transform="translate(300 286) scale(1.05)">' + performer(look) + '</g>',
    // tip bucket on the floor beside the stool
    '<ellipse cx="262" cy="341" rx="26" ry="5" fill="#000" opacity=".5"/>',
    '<path d="M246 314L278 314L274 340L250 340Z" fill="#6f6b5d" stroke="' + D + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M247 322H277M249 332H275" stroke="' + D + '" stroke-opacity=".45" stroke-width="1.2"/>',
    '<ellipse cx="262" cy="314" rx="16" ry="4" fill="#2c1912" stroke="' + D + '" stroke-width="1.4"/><g fill="#ffd34e" stroke="' + D + '" stroke-width=".7"><circle cx="256" cy="314" r="2.4"/><circle cx="263" cy="315" r="2.4"/><circle cx="268" cy="313.5" r="2.4"/></g>',
    '<path d="M246 316Q262 296 278 316" fill="none" stroke="#8c8777" stroke-width="1.6"/>',
    // front patrons (they get up, toss, and sit back down)
    '<g class="tj-a tj-sa1" transform="translate(130 362)">' + seated({ s: .95, top: '#4a483f', hair: '<path d="M-11 -120Q0 -132 11 -120L10 -114Q0 -120 -10 -114Z" fill="#2c1912"/>' }) + '</g>',
    '<g class="tj-a tj-sa2" transform="translate(484 366) scale(-1 1)">' + seated({ s: .95, top: '#6e644c', skin: '#b98a62', hair: '<path d="M-11 -118Q0 -134 11 -118L10 -112Q0 -121 -10 -112Z" fill="#1a1a18"/><rect x="-12" y="-122" width="24" height="5" rx="2" fill="#c0392b" stroke="' + D + '" stroke-width="1"/>' }) + '</g>',
    '<g transform="translate(130 362)">' + tableMug(52, 0, 0.4) + '</g><g transform="translate(484 366)">' + tableMug(-52, 0, 1.3) + '</g>',
    WALKS.map(function (w) { return '<g class="tj-a tj-wk' + w.n + '"><g class="tj-a tj-dr' + w.n + '">' + walker(w) + '</g></g>'; }).join(''),
    P.kidDancer({ x: 52, y: 368, s: .62, top: '#8a4a1c', skirt: true, hair: '#2c1912', delay: 0 }) + P.kidDancer({ x: 98, y: 374, s: .58, top: '#3a6ea5', hair: '#6b4e1e', delay: .3 }) + P.kidBlocks({ x: 536, y: 374, s: .6, top: '#5a7a4a', hair: '#1a1a18', delay: 0 }),
    // pendant lamps (in front of banner)
    lamp(150, 30), lamp(450, 30), lamp(584, 34),
    WALKS.map(function (c) { return '<g class="tj-coin tj-a tj-k' + c.n + '"><circle r="9" fill="#ffd34e" opacity=".28"/><circle r="5.2" fill="#ffd34e" stroke="' + D + '" stroke-width="1.4"/><circle r="3" fill="none" stroke="#b8860b" stroke-width="1"/><circle cx="-1.8" cy="-1.8" r="1.4" fill="#fff6d6"/></g>'; }).join(''),
    '<g class="tip-jar-notes" fill="#e8b84b"><text class="tj-a tj-note" x="372" y="226" font-size="22">&#9834;</text><text class="tj-a tj-note" x="398" y="200" font-size="17" style="animation-delay:-1.2s">&#9835;</text></g>',
    '<rect width="600" height="380" fill="url(#tj-vig)"/>',
    '</svg>'
  ].join('');
  return { svg: svg, css: css };
}
module.exports = { build: build };
