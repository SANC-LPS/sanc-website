// Shared pieces for the indoor tip-jar scenes (coffee shop, church): the four performers, seated patrons,
// walkers who get up and toss a coin into the bucket, the hanging banner, and the little kids.
// Build-time only (Node); nothing here reads site.json.

const D = '#0d0d0b', CREAM = '#e8e0cc', GOLD = '#e8b84b', WOOD = '#6b4e1e';
const PERIOD = 40, FLIGHT = 0.75;

function seated(o) {
  // origin = floor under the chair; faces right (flip with scale(-1 1) outside)
  const skin = o.skin || '#d9c9a6';
  return '<g transform="scale(' + o.s + ')">' +
    '<ellipse cx="6" cy="2" rx="30" ry="5" fill="#000" opacity=".45"/>' +
    (o.nochair ? '' : '<path d="M-22 -44V-98M-22 -44H8M-20 -44L-22 0M6 -44L8 0" stroke="' + WOOD + '" stroke-width="4" fill="none"/>') +
    '<path d="M4 -42L30 -40L32 -2" stroke="#2b2a27" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<rect x="26" y="-6" width="16" height="7" rx="3" fill="' + D + '"/>' +
    '<path d="M-14 -104Q-17 -76 -16 -44L14 -44Q14 -76 11 -104Z" fill="' + o.top + '" stroke="' + D + '" stroke-width="1.5" stroke-linejoin="round"/>' +
    (o.nomug ? '<path d="M8 -96L22 -76L16 -62" stroke="' + o.top + '" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' :
    '<g class="tj-a tj-sip"><path d="M8 -96L22 -74L30 -84" stroke="' + o.top + '" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<rect x="26" y="-96" width="11" height="12" rx="2" fill="' + CREAM + '" stroke="' + D + '" stroke-width="1.2"/></g>') +
    '<circle cx="0" cy="-116" r="11" fill="' + skin + '" stroke="' + D + '" stroke-width="1.5"/>' + o.hair + '</g>';
}


function walker(w) {
  const dk = D;
  return '<g transform="scale(.8)">' +
    '<ellipse cx="0" cy="2" rx="22" ry="5" fill="#000" opacity=".45"/>' +
    '<g class="tj-a tj-wl' + w.n + 'A"><rect x="-7" y="-52" width="6.5" height="48" rx="3" fill="#2b2a27" stroke="' + dk + '" stroke-width="1.2"/><rect x="-9" y="-6" width="14" height="6.5" rx="3" fill="' + dk + '"/></g>' +
    '<g class="tj-a tj-wl' + w.n + 'B"><rect x="1" y="-52" width="6.5" height="48" rx="3" fill="#2b2a27" stroke="' + dk + '" stroke-width="1.2"/><rect x="-1" y="-6" width="14" height="6.5" rx="3" fill="' + dk + '"/></g>' +
    '<path d="M-15 -128Q-18 -90 -22 -44L22 -44Q18 -90 15 -128Z" fill="' + w.coat + '" stroke="' + dk + '" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<circle cx="0" cy="-142" r="9.5" fill="#d9c9a6" stroke="' + dk + '" stroke-width="1.5"/><path d="' + w.hair + '" fill="' + w.hairc + '"/>' +
    (w.band ? '<rect x="-10" y="-150" width="20" height="4" rx="1.5" fill="#c0392b" stroke="' + dk + '" stroke-width="1"/>' : '') +
    '<g class="tj-a tj-arm' + w.n + '"><path d="M8 -122L16 -100L26 -108" stroke="' + w.coat + '" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="26" cy="-108" r="4" fill="#d9c9a6" stroke="' + dk + '" stroke-width="1"/></g>' +
    '</g>';
}

function tableMug(x, y, k) {
  return '<g transform="translate(' + x + ' ' + y + ')"><path d="M0 -40V0M-14 0H14" stroke="#4a483f" stroke-width="4"/><ellipse cx="0" cy="-42" rx="26" ry="6" fill="#8a7f62" stroke="' + D + '" stroke-width="1.3"/>' +
    '<rect x="-4" y="-56" width="10" height="12" rx="2" fill="' + CREAM + '" stroke="' + D + '" stroke-width="1.1"/>' +
    '<path class="tj-a tj-steam" style="animation-delay:-' + k + 's" d="M0 -58q-3-6 0-11t0-9" stroke="' + CREAM + '" stroke-opacity=".5" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>';
}

function performer(look) {
  const emo = look === 'emo', sk = look === 'skater', mt = look === 'metal';
  const shirt = emo ? '#2b2a27' : sk ? '#d9d3c0' : mt ? '#161614' : '#6b6a60';
  const jeans = emo ? '#161614' : sk ? '#8a7f62' : mt ? '#1a1a18' : '#3a4048';
  const shoeC = (emo || sk) ? CREAM : D;
  const skin = '#d9c9a6';
  const clip = '<clipPath id="tj-torso"><path d="M-14 -102Q-18 -72 -16 -46L16 -46Q16 -72 12 -102Z"/></clipPath>';
  const emblem = mt ? '<g clip-path="url(#tj-torso)"><path d="M-8 -92L2 -92L-2 -82L8 -82L-6 -62L-2 -76L-9 -76Z" fill="' + CREAM + '" stroke="' + D + '" stroke-width="1" stroke-linejoin="round"/></g>' : '';
  const skStripe = sk ? '<g clip-path="url(#tj-torso)"><path d="M-20 -80H20" stroke="#c0392b" stroke-width="5"/><path d="M-20 -72H20" stroke="' + D + '" stroke-width="2"/></g>' : '';
  const stripes = emblem + skStripe + (emo ? '<g clip-path="url(#tj-torso)" stroke="#8c8777" stroke-width="3"><path d="M-20 -96H20M-20 -86H20M-20 -76H20M-20 -66H20M-20 -56H20"/></g>' : '');
  const vest = (emo || sk || mt) ? '' :
    '<path d="M-14 -102Q-17 -74 -16 -46L-6 -46L-5 -98ZM12 -102Q15 -74 16 -46L6 -46L5 -98Z" fill="#1a1a18" stroke="' + D + '" stroke-width="1.3"/>' +
    '<g fill="' + CREAM + '"><circle cx="-12" cy="-94" r="1.5"/><circle cx="-14" cy="-84" r="1.5"/><circle cx="-15" cy="-74" r="1.5"/><circle cx="12" cy="-94" r="1.5"/><circle cx="14" cy="-84" r="1.5"/><circle cx="15" cy="-74" r="1.5"/></g>' +
    '<path d="M-16 -64L-9 -58M-15 -56L-8 -50" stroke="#c0392b" stroke-width="1.6"/>';
  const hair = sk ?
    '<path d="M-12 -119Q-13 -133 0 -133Q13 -133 12 -119Q0 -125 -12 -119Z" fill="#8c8777" stroke="' + D + '" stroke-width="1.3" stroke-linejoin="round"/><path d="M-12 -119L-17 -116L-12 -113" fill="#8c8777" stroke="' + D + '" stroke-width="1.2" stroke-linejoin="round"/><circle cx="0" cy="-133" r="1.8" fill="' + GOLD + '"/><path d="M-12 -112Q-14 -108 -12 -105M12 -112Q14 -108 12 -105" stroke="#6b4e1e" stroke-width="3" fill="none" stroke-linecap="round"/>' :
    mt ?
    '<path d="M-12 -118Q-13 -131 0 -131Q13 -131 12 -118L17 -90L9 -94L8 -112Q0 -119 -8 -112L-9 -94L-17 -90Z" fill="#3a2a1a" stroke="' + D + '" stroke-width="1.2" stroke-linejoin="round"/>' :
    emo ?
    '<path d="M-12 -118Q-12 -131 2 -130Q13 -129 12 -116L10 -118Q7 -123 -2 -121Q-8 -118 -9 -108Q-13 -110 -12 -118Z" fill="#0d0d0b" stroke="' + CREAM + '" stroke-opacity=".35" stroke-width=".8"/>' +
    '<path d="M-12 -118Q-14 -108 -9 -100L-6 -107Q-9 -112 -6 -118Z" fill="#0d0d0b"/><path d="M-9 -121Q4 -116 12 -118L9 -110Q1 -112 -6 -108Z" fill="#0d0d0b"/>' :
    '<path d="M-6 -124L-4 -140L-1 -126L1 -143L4 -126L7 -140L8 -124Z" fill="#c0392b" stroke="' + D + '" stroke-width="1.3" stroke-linejoin="round"/><path d="M-10 -122Q0 -127 10 -122" stroke="#1a1a18" stroke-width="3" fill="none"/>';
  const eyes = '<circle cx="4" cy="-116" r="1.3" fill="' + D + '"/><circle cx="-4" cy="-116" r="1.3" fill="' + D + '"/>';
  const guitar = '<g transform="translate(8 -60) rotate(20) scale(.72)">' +
    '<rect x="-84" y="-5" width="60" height="9" fill="#2c1912" stroke="' + D + '" stroke-width="1.4"/><rect x="-96" y="-8" width="14" height="15" rx="2" fill="' + GOLD + '" stroke="' + D + '" stroke-width="1.4"/>' +
    '<g fill="' + GOLD + '" stroke="' + D + '" stroke-width="2.2" stroke-linejoin="round"><ellipse cx="-14" cy="0" rx="17" ry="14"/><ellipse cx="14" cy="1" rx="23" ry="19"/></g>' +
    '<circle cx="4" cy="0" r="7.5" fill="' + D + '"/></g>';
  // straight legs, shown only while the performer stands up, bows and walks off (or walks in); see CHANGE_CSS
  const leg = function (x, k) {
    return '<g class="tj-a tj-sl' + k + '"><rect x="' + x + '" y="-48" width="7" height="' + (sk ? 22 : 46) + '" rx="3" fill="' + jeans + '" stroke="' + D + '" stroke-width="1.2"/>' +
      (sk ? '<rect x="' + x + '" y="-27" width="7" height="20" rx="3" fill="' + skin + '" stroke="' + D + '" stroke-width="1.2"/>' : '') +
      '<rect x="' + (x - 2) + '" y="-7" width="15" height="8" rx="3" fill="' + shoeC + '" stroke="' + D + '" stroke-width="1.2"/></g>';
  };
  const standLegs = '<g class="tj-standlegs">' + leg(-9, 'A') + leg(2, 'B') + '</g>';
  return '<defs>' + clip + '</defs>' +
    '<ellipse cx="6" cy="2" rx="40" ry="6" fill="#000" opacity=".5"/>' +
    '<path d="M-18 -44L-24 0M18 -44L24 0M-20 -22H20" stroke="' + WOOD + '" stroke-width="4"/><ellipse cx="0" cy="-44" rx="24" ry="6" fill="#a8771f" stroke="' + D + '" stroke-width="1.4"/>' +
    '<g class="tj-sitlegs">' +
    (sk ? '<path d="M22 -42L22 -8" stroke="' + skin + '" stroke-width="7" stroke-linecap="round"/><path d="M-4 -46L22 -42" stroke="' + jeans + '" stroke-width="13" stroke-linecap="round" fill="none"/>' : '<path d="M-4 -46L22 -42L22 -4" stroke="' + jeans + '" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>') +
    ((emo || sk || mt) ? '' : '<path d="M17 -30L27 -28" stroke="#6a7078" stroke-width="3"/>') +
    '<rect x="14" y="-7" width="18" height="8" rx="3" fill="' + shoeC + '" stroke="' + D + '" stroke-width="1.2"/>' +
    '<g class="tj-a tj-tap">' + (sk ? '<path d="M34 -38L36 -8" stroke="' + skin + '" stroke-width="7" stroke-linecap="round"/><path d="M6 -42L34 -38" stroke="' + jeans + '" stroke-width="13" stroke-linecap="round"/>' : '<path d="M6 -42L34 -38L36 -4" stroke="' + jeans + '" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>') +
    '<rect x="28" y="-8" width="20" height="9" rx="3" fill="' + shoeC + '" stroke="' + D + '" stroke-width="1.3"/>' +
    (emo ? '<path d="M30 -4H46" stroke="' + D + '" stroke-width="1.4"/>' : '') + '</g></g>' +
    '<g class="tj-person">' + standLegs + '<g class="tj-bow">' +
    '<path d="M-14 -102Q-18 -72 -16 -46L16 -46Q16 -72 12 -102Z" fill="' + shirt + '" stroke="' + D + '" stroke-width="1.6" stroke-linejoin="round"/>' + stripes + vest +
    '<path d="M-16 -50H16" stroke="' + D + '" stroke-width="4"/>' + (emo ? '<g fill="' + CREAM + '"><circle cx="-6" cy="-50" r="1.3"/><circle cx="0" cy="-50" r="1.3"/><circle cx="6" cy="-50" r="1.3"/></g>' : '') +
    guitar +
    '<path d="M-10 -98L-24 -84L-38 -78" stroke="' + shirt + '" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="-40" cy="-78" r="4.5" fill="#d9c9a6" stroke="' + D + '" stroke-width="1.2"/>' +
    '<g class="tj-a tj-strum"><path d="M8 -98L22 -76L14 -60" stroke="' + shirt + '" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    (emo ? '<path d="M19 -78L24 -72" stroke="#c0392b" stroke-width="4"/>' : '<path d="M19 -78L24 -72" stroke="' + D + '" stroke-width="4"/>') +
    '<circle cx="13" cy="-58" r="4.5" fill="#d9c9a6" stroke="' + D + '" stroke-width="1.2"/></g>' +
    '<g class="tj-a tj-head"><circle cx="0" cy="-114" r="11.5" fill="#d9c9a6" stroke="' + D + '" stroke-width="1.5"/>' + hair + eyes + (mt ? '<path d="M-5 -108Q0 -99 5 -108Q0 -105 -5 -108Z" fill="#2c1912" stroke="' + D + '" stroke-width="1"/>' : '') + '</g></g></g>';
}

function motion(WALKS, BUCKET) {
  const pcs = function (t) { return (t / PERIOD * 100).toFixed(3) + '%'; };
  const walkCss = WALKS.map(function (w) {
    const sx = w.seat[0], sy = w.seat[1], tx = w.spot[0], ty = w.spot[1];
    const pos = function (x, y) { return 'transform:translate(' + x + 'px,' + y + 'px)'; };
    let body = '0%{opacity:0}', away = '0%{opacity:1}', dir = '0%{transform:scaleX(' + w.face + ')}', arm = '0%{transform:rotate(0)}', la = '0%{transform:rotate(0)}', lb = '0%{transform:rotate(0)}';
    w.ev.forEach(function (e) {
      body += pcs(e.t0 - 0.01) + '{opacity:0;' + pos(sx, sy) + '}' + pcs(e.t0) + '{opacity:1;' + pos(sx, sy) + '}' + pcs(e.arrive) + '{opacity:1;' + pos(tx, ty) + '}' + pcs(e.leave) + '{opacity:1;' + pos(tx, ty) + '}' + pcs(e.end) + '{opacity:1;' + pos(sx, sy) + '}' + pcs(e.end + 0.01) + '{opacity:0}';
      away += pcs(e.t0 - 0.01) + '{opacity:1}' + pcs(e.t0) + '{opacity:0}' + pcs(e.end) + '{opacity:0}' + pcs(e.end + 0.01) + '{opacity:1}';
      dir += pcs(e.leave - 0.01) + '{transform:scaleX(' + w.face + ')}' + pcs(e.leave) + '{transform:scaleX(' + -w.face + ')}' + pcs(e.end + 0.005) + '{transform:scaleX(' + -w.face + ')}' + pcs(e.end + 0.01) + '{transform:scaleX(' + w.face + ')}';
      arm += pcs(e.toss - 0.45) + '{transform:rotate(0)}' + pcs(e.toss - 0.1) + '{transform:rotate(-95deg)}' + pcs(e.toss + 0.1) + '{transform:rotate(-40deg)}' + pcs(e.toss + 0.5) + '{transform:rotate(0)}';
      const seg = function (a0, b0, ph) { let k = '', i = 0, t; for (t = a0; t < b0; t += 0.3) { k += pcs(t) + '{transform:rotate(' + (((i++ + ph) % 2) ? 22 : -22) + 'deg)}'; } return k + pcs(b0) + '{transform:rotate(0)}'; };
      [[0, 'la'], [1, 'lb']].forEach(function (p) {
        const k = pcs(e.t0 - 0.01) + '{transform:rotate(0)}' + seg(e.t0, e.arrive, p[0]) + pcs(e.leave) + '{transform:rotate(0)}' + seg(e.leave, e.end, p[0]);
        if (p[1] === 'la') la += k; else lb += k;
      });
    });
    const close = function (k) { return k + '100%{' + k.slice(k.lastIndexOf('{') + 1, k.lastIndexOf('}')) + '}'; };
    body += '100%{opacity:0}'; away += '100%{opacity:1}'; dir += '100%{transform:scaleX(' + w.face + ')}'; arm += '100%{transform:rotate(0)}'; la += '100%{transform:rotate(0)}'; lb += '100%{transform:rotate(0)}';
    const kf = function (name, frames) { return '@keyframes ' + name + w.n + '{' + frames + '}'; };
    return kf('tj-wk', body) + kf('tj-sa', away) + kf('tj-dr', dir) + kf('tj-am', arm) + kf('tj-lA', la) + kf('tj-lB', lb) +
      '#tip-jar .tj-wk' + w.n + '{opacity:0;animation:tj-wk' + w.n + ' ' + PERIOD + 's linear infinite}' +
      '#tip-jar .tj-sa' + w.n + '{animation:tj-sa' + w.n + ' ' + PERIOD + 's linear infinite}' +
      '#tip-jar .tj-dr' + w.n + '{animation:tj-dr' + w.n + ' ' + PERIOD + 's linear infinite}' +
      '#tip-jar .tj-wl' + w.n + 'A{transform-box:fill-box;transform-origin:50% 0;animation:tj-lA' + w.n + ' ' + PERIOD + 's linear infinite}' +
      '#tip-jar .tj-wl' + w.n + 'B{transform-box:fill-box;transform-origin:50% 0;animation:tj-lB' + w.n + ' ' + PERIOD + 's linear infinite}' +
      '#tip-jar .tj-arm' + w.n + '{transform-box:fill-box;transform-origin:20% 0;animation:tj-am' + w.n + ' ' + PERIOD + 's ease-in-out infinite}';
  }).join('');
  const coinCss = WALKS.map(function (w) {
    const x0 = w.spot[0] + w.face * 22 * .8, y0 = w.spot[1] - 108 * .8, x1 = BUCKET[0] + (w.face === 1 ? -2 : 2), y1 = BUCKET[1] - 18;
    let f = '0%{opacity:0}';
    w.ev.forEach(function (e) {
      f += pcs(e.toss - 0.02) + '{opacity:0;transform:translate(' + x0 + 'px,' + y0 + 'px)}';
      [0, 0.25, 0.5, 0.75, 1].forEach(function (u) {
        const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u - 34 * 4 * u * (1 - u);
        f += pcs(e.toss + 0.6 * u) + '{opacity:1;transform:translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)}';
      });
      f += pcs(e.toss + 0.72) + '{opacity:0}';
    });
    return '@keyframes tj-k' + w.n + '{' + f + '100%{opacity:0}}#tip-jar .tj-k' + w.n + '{animation:tj-k' + w.n + ' ' + PERIOD + 's linear infinite}';
  }).join('');
  return walkCss + coinCss;
}

// Hanging banner for the indoor rooms: straight edges (no wind indoors), a swallow-tail bottom, centred on x=0, top at y=0.
function banner(logo, paper) {
  return '<path d="M-84 0H84V76L0 66L-84 76Z" fill="' + (paper || '#e8e0cc') + '" stroke="#0d0d0b" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M-84 7H84" stroke="#0d0d0b" stroke-opacity=".35" stroke-width="2"/>' +
    (logo ? '<image href="' + logo + '" x="-78" y="12" width="54" height="50" preserveAspectRatio="xMidYMid meet"/>' : '<path d="M-52 14v44M-66 28h28" stroke="#0d0d0b" stroke-width="6" stroke-linecap="round"/>') +
    '<text x="28" y="38" text-anchor="middle" font-family="Bebas Neue,Impact,sans-serif" font-size="19" textLength="92" lengthAdjust="spacingAndGlyphs" fill="#0d0d0b">SECOND ADAM</text>' +
    '<text x="28" y="53" text-anchor="middle" font-family="Bebas Neue,Impact,sans-serif" font-size="10" textLength="92" lengthAdjust="spacingAndGlyphs" fill="#0d0d0b">&amp; THE NEW CREATIONS</text>';
}


// Little kids. kidDancer hops and swings its arms; kidBlocks sits on the floor stacking blocks.
// o: x, y (feet), s (scale), top (shirt colour), skirt (true = dress), hair (colour), delay (seconds, offsets the beat).
function kidDancer(o) {
  const skin = '#d9c9a6', dl = ' style="animation-delay:-' + (o.delay || 0) + 's"';
  const body = o.skirt ?
    '<path d="M-7 -44L7 -44L16 -9L-16 -9Z" fill="' + o.top + '" stroke="' + D + '" stroke-width="1.3" stroke-linejoin="round"/>' :
    '<path d="M-8 -44L8 -44L9 -24L-9 -24Z" fill="' + o.top + '" stroke="' + D + '" stroke-width="1.3" stroke-linejoin="round"/><rect x="-9" y="-25" width="18" height="9" rx="2" fill="#3a4048" stroke="' + D + '" stroke-width="1.1"/>';
  const pig = o.skirt ? '<path d="M-10 -58Q-20 -54 -17 -44M10 -58Q20 -54 17 -44" stroke="' + o.hair + '" stroke-width="4" fill="none" stroke-linecap="round"/>' : '';
  return '<g transform="translate(' + o.x + ' ' + o.y + ') scale(' + o.s + ')">' +
    '<ellipse cx="0" cy="2" rx="16" ry="4" fill="#000" opacity=".4"/>' +
    '<g class="tj-a tj-hop"' + dl + '>' +
    '<g class="tj-a tj-kickA"' + dl + '><rect x="-6" y="-18" width="5" height="16" rx="2" fill="' + skin + '" stroke="' + D + '" stroke-width="1"/><ellipse cx="-3" cy="-2" rx="6" ry="3" fill="' + D + '"/></g>' +
    '<g class="tj-a tj-kickB"' + dl + '><rect x="1" y="-18" width="5" height="16" rx="2" fill="' + skin + '" stroke="' + D + '" stroke-width="1"/><ellipse cx="4" cy="-2" rx="6" ry="3" fill="' + D + '"/></g>' +
    body +
    '<g class="tj-a tj-kidA"' + dl + '><path d="M-6 -42L-18 -32" stroke="' + skin + '" stroke-width="4.5" stroke-linecap="round"/></g>' +
    '<g class="tj-a tj-kidB"' + dl + '><path d="M6 -42L18 -32" stroke="' + skin + '" stroke-width="4.5" stroke-linecap="round"/></g>' +
    pig + '<circle cx="0" cy="-54" r="10" fill="' + skin + '" stroke="' + D + '" stroke-width="1.4"/>' +
    '<path d="M-10 -56Q0 -70 10 -56Q0 -60 -10 -56Z" fill="' + o.hair + '" stroke="' + D + '" stroke-width="1"/>' +
    '<circle cx="-3.5" cy="-54" r="1.2" fill="' + D + '"/><circle cx="3.5" cy="-54" r="1.2" fill="' + D + '"/><path d="M-3 -49Q0 -46 3 -49" stroke="' + D + '" stroke-width="1.1" fill="none" stroke-linecap="round"/>' +
    '</g></g>';
}

function kidBlocks(o) {
  const skin = '#d9c9a6', dl = ' style="animation-delay:-' + (o.delay || 0) + 's"';
  return '<g transform="translate(' + o.x + ' ' + o.y + ') scale(' + o.s + ')">' +
    '<ellipse cx="14" cy="2" rx="40" ry="5" fill="#000" opacity=".4"/>' +
    '<rect x="2" y="-8" width="30" height="7" rx="3" fill="' + skin + '" stroke="' + D + '" stroke-width="1"/><ellipse cx="34" cy="-4" rx="5" ry="3.5" fill="' + D + '"/>' +
    '<path d="M-8 -38L8 -38L9 -8L-9 -8Z" fill="' + o.top + '" stroke="' + D + '" stroke-width="1.3" stroke-linejoin="round"/>' +
    '<g class="tj-a tj-kidP"' + dl + '><path d="M6 -34L26 -20L40 -22" stroke="' + skin + '" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>' +
    '<circle cx="0" cy="-48" r="10" fill="' + skin + '" stroke="' + D + '" stroke-width="1.4"/><path d="M-10 -50Q0 -64 10 -50Q0 -54 -10 -50Z" fill="' + o.hair + '" stroke="' + D + '" stroke-width="1"/>' +
    '<circle cx="-3.5" cy="-48" r="1.2" fill="' + D + '"/><circle cx="3.5" cy="-48" r="1.2" fill="' + D + '"/><path d="M-3 -43Q0 -40 3 -43" stroke="' + D + '" stroke-width="1.1" fill="none" stroke-linecap="round"/>' +
    '<rect x="44" y="-12" width="12" height="12" fill="#3a6ea5" stroke="' + D + '" stroke-width="1.1"/><rect x="58" y="-12" width="12" height="12" fill="#c0392b" stroke="' + D + '" stroke-width="1.1"/>' +
    '<rect class="tj-a tj-blk"' + dl + ' x="51" y="-24" width="12" height="12" fill="' + GOLD + '" stroke="' + D + '" stroke-width="1.1"/></g>';
}

// kidReader: a child sitting on the ground reading an open book (feet at 0,0, same size as kidDancer).
function kidReader(o) {
  const skin = '#d9c9a6', P = ' stroke="' + D + '" stroke-width="1.3" stroke-linejoin="round"';
  const body = o.skirt ?
    '<path d="M-9 -34L9 -34L18 -6L-18 -6Z" fill="' + o.top + '"' + P + '/>' :
    '<path d="M-9 -34L9 -34L10 -12L-10 -12Z" fill="' + o.top + '"' + P + '/><rect x="-10" y="-13" width="20" height="8" rx="2" fill="#3a4048" stroke="' + D + '" stroke-width="1.1"/>';
  const pig = o.skirt ? '<path d="M-10 -50Q-20 -46 -17 -37M10 -50Q20 -46 17 -37" stroke="' + o.hair + '" stroke-width="4" fill="none" stroke-linecap="round"/>' : '';
  const lines = '<path d="M-11 -23L-3 -21M-11 -19L-3 -17" stroke="' + D + '" stroke-opacity=".45" stroke-width="1" fill="none"/>';
  return '<ellipse cx="0" cy="2" rx="22" ry="4" fill="#000" opacity=".4"/>' +
    '<rect x="-15" y="-7" width="30" height="7" rx="3.5" fill="' + skin + '" stroke="' + D + '" stroke-width="1"/><ellipse cx="-15" cy="-3" rx="4" ry="3.5" fill="' + D + '"/><ellipse cx="15" cy="-3" rx="4" ry="3.5" fill="' + D + '"/>' +
    body +
    '<path d="M-17 -11L0 -7L17 -11" stroke="#6b4e1e" stroke-width="4" fill="none" stroke-linecap="round"/>' +
    '<path d="M-14 -12L0 -9L0 -24L-14 -27Z" fill="' + CREAM + '" stroke="' + D + '" stroke-width="1.1" stroke-linejoin="round"/>' + lines +
    '<g class="tj-a tj-page"><path d="M0 -9L14 -12L14 -27L0 -24Z" fill="' + CREAM + '" stroke="' + D + '" stroke-width="1.1" stroke-linejoin="round"/></g>' +
    '<path d="M-7 -31L-13 -17M7 -31L13 -17" stroke="' + skin + '" stroke-width="4.5" stroke-linecap="round"/>' +
    '<g class="tj-a tj-nod">' + pig + '<circle cx="0" cy="-46" r="10" fill="' + skin + '" stroke="' + D + '" stroke-width="1.4"/>' +
    '<path d="M-10 -48Q0 -62 10 -48Q0 -52 -10 -48Z" fill="' + o.hair + '" stroke="' + D + '" stroke-width="1"/>' +
    '<circle cx="-3.5" cy="-44.5" r="1.2" fill="' + D + '"/><circle cx="3.5" cy="-44.5" r="1.2" fill="' + D + '"/><path d="M-3 -40Q0 -38 3 -40" stroke="' + D + '" stroke-width="1.1" fill="none" stroke-linecap="round"/></g>';
}

// kidPlayer: a child who dances, skips over to a spot nearer the storefront, sits down to read a book, then gets up and
// dances again. One cycle lasts about o.period seconds; a small script on the page re-rolls the period and start time
// for every kid at random on each visit (o.delay is the starting point without it).
// o: x, y (home, feet), s (scale), dx, dy (the reading spot, relative to home, in the kid's own units), ks (scale at the spot).
function kidPlayer(o) {
  const per = o.period || 20;
  return '<g class="tj-kid" data-p="' + per + '" transform="translate(' + o.x + ' ' + o.y + ') scale(' + o.s + ')" style="--kp:' + per + 's;--kd:-' + (o.delay || 0) + 's;--dx:' + o.dx + 'px;--dy:' + o.dy + 'px;--ks:' + o.ks + '">' +
    '<g class="tj-a tj-kmove">' +
    '<g class="tj-a tj-kdance">' + kidDancer({ x: 0, y: 0, s: 1, top: o.top, skirt: o.skirt, hair: o.hair, delay: o.delay || 0 }) + '</g>' +
    '<g class="tj-a tj-kread">' + kidReader(o) + '</g>' +
    '</g></g>';
}

const KIDS_CSS = [
  '@keyframes tj-kmove{0%,34%{transform:translate(0,0) scale(1)}42%,72%{transform:translate(var(--dx),var(--dy)) scale(var(--ks))}80%,100%{transform:translate(0,0) scale(1)}}',
  '@keyframes tj-kdance{0%,41%{opacity:1}43%,71%{opacity:0}73%,100%{opacity:1}}',
  '@keyframes tj-kread{0%,41%{opacity:0}43%,71%{opacity:1}73%,100%{opacity:0}}',
  '@keyframes tj-nod{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(4deg)}}',
  '@keyframes tj-page{0%,78%,100%{transform:scaleX(1)}88%{transform:scaleX(.06)}}',
  '@keyframes tj-hop{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}',
  '@keyframes tj-kidA{0%,100%{transform:rotate(-70deg)}50%{transform:rotate(20deg)}}',
  '@keyframes tj-kidB{0%,100%{transform:rotate(70deg)}50%{transform:rotate(-20deg)}}',
  '@keyframes tj-kick{0%,100%{transform:rotate(-16deg)}50%{transform:rotate(16deg)}}',
  '@keyframes tj-blk{0%,18%{transform:translateY(0)}34%,62%{transform:translateY(-22px)}78%,100%{transform:translateY(0)}}',
  '@keyframes tj-kidP{0%,18%{transform:rotate(0)}34%,62%{transform:rotate(-14deg)}78%,100%{transform:rotate(0)}}',
  '#tip-jar .tj-kread{opacity:0}',
  '#tip-jar .tj-kmove{animation:tj-kmove var(--kp,20s) ease-in-out var(--kd,0s) infinite}',
  '#tip-jar .tj-kdance{animation:tj-kdance var(--kp,20s) linear var(--kd,0s) infinite}',
  '#tip-jar .tj-kread{animation:tj-kread var(--kp,20s) linear var(--kd,0s) infinite}',
  '#tip-jar .tj-nod{transform-box:fill-box;transform-origin:50% 100%;animation:tj-nod 3.4s ease-in-out infinite}',
  '#tip-jar .tj-page{transform-box:fill-box;transform-origin:0 50%;animation:tj-page 5.5s ease-in-out infinite}',
  '#tip-jar .tj-hop{animation:tj-hop .6s ease-in-out infinite}',
  '#tip-jar .tj-kidA{transform-box:fill-box;transform-origin:100% 0;animation:tj-kidA .6s ease-in-out infinite}',
  '#tip-jar .tj-kidB{transform-box:fill-box;transform-origin:0 0;animation:tj-kidB .6s ease-in-out infinite}',
  '#tip-jar .tj-kickA{transform-box:fill-box;transform-origin:50% 0;animation:tj-kick .6s ease-in-out infinite}',
  '#tip-jar .tj-kickB{transform-box:fill-box;transform-origin:50% 0;animation:tj-kick .6s ease-in-out -.3s infinite}',
  '#tip-jar .tj-blk{animation:tj-blk 4s ease-in-out infinite}',
  '#tip-jar .tj-kidP{transform-box:fill-box;transform-origin:0 0;animation:tj-kidP 4s ease-in-out infinite}'
].join('\n');

// Artist change-over (indoor rooms): the performer stands, bows, walks off; the next one walks in and sits.
// JS adds .tj-out (2.6 s) then .tj-in (1.7 s) to #tip-jar; keep those two durations in step with the switcher script.
const CHANGE_CSS = [
  '#tip-jar .tj-standlegs{opacity:0}',
  '@keyframes tj-slA{0%,100%{transform:rotate(20deg)}50%{transform:rotate(-20deg)}}',
  '@keyframes tj-slB{0%,100%{transform:rotate(-20deg)}50%{transform:rotate(20deg)}}',
  '#tip-jar .tj-slA{transform-origin:-5px -46px}#tip-jar .tj-slB{transform-origin:6px -46px}',
  '#tip-jar.tj-out .tj-sitlegs,#tip-jar.tj-in .tj-sitlegs{opacity:0}',
  '#tip-jar.tj-out .tj-standlegs,#tip-jar.tj-in .tj-standlegs{opacity:1}',
  '#tip-jar.tj-out .tj-strum,#tip-jar.tj-out .tj-tap,#tip-jar.tj-in .tj-strum,#tip-jar.tj-in .tj-tap{animation:none}',
  '@keyframes tj-leave{0%{transform:translate(0,8px);opacity:1}8%{transform:translate(0,0)}46%{transform:translate(0,0)}100%{transform:translate(-440px,0);opacity:1}}',
  '@keyframes tj-bowk{0%,16%{transform:rotate(0)}30%,40%{transform:rotate(34deg)}52%,100%{transform:rotate(0)}}',
  '@keyframes tj-arrive{0%{transform:translate(480px,0)}100%{transform:translate(0,0)}}',
  '#tip-jar.tj-out .tj-person{animation:tj-leave 2.6s ease-in-out forwards}',
  '#tip-jar.tj-out .tj-bow{transform-origin:0px -46px;animation:tj-bowk 2.6s ease-in-out forwards}',
  '#tip-jar.tj-out .tj-slA{animation:tj-slA .36s linear 1.2s infinite}#tip-jar.tj-out .tj-slB{animation:tj-slB .36s linear 1.2s infinite}',
  '#tip-jar.tj-in .tj-person{animation:tj-arrive 1.7s ease-out forwards}',
  '#tip-jar.tj-in .tj-slA{animation:tj-slA .36s linear infinite}#tip-jar.tj-in .tj-slB{animation:tj-slB .36s linear infinite}',
  '@media (prefers-reduced-motion:reduce){#tip-jar.tj-out .tj-person,#tip-jar.tj-in .tj-person,#tip-jar .tj-bow,#tip-jar .tj-slA,#tip-jar .tj-slB{animation:none!important}}'
].join('');

module.exports = { kidPlayer: kidPlayer, kidReader: kidReader, CHANGE_CSS: CHANGE_CSS, D: D, CREAM: CREAM, GOLD: GOLD, WOOD: WOOD, PERIOD: PERIOD, seated: seated, tableMug: tableMug, walker: walker,
  performer: performer, banner: banner, motion: motion, kidDancer: kidDancer, kidBlocks: kidBlocks, KIDS_CSS: KIDS_CSS };
