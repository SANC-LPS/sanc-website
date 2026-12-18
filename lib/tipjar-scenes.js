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
function build(scene, opts) {
  const id = scene || 'street';
  if (!SCENES[id]) throw new Error('site.json tipJar.scene must be one of ' + SCENE_IDS.join(', ') + ', got: ' + scene);
  const pal = (opts && opts.palette) || {};
  const out = SCENES[id].build(Object.assign({}, opts, { paper: pal.paper || null }));
  let svg = out.svg, css = out.css;
  if (pal.accent) { svg = svg.split('#e8b84b').join(pal.accent); css = css.split('#e8b84b').join(pal.accent); }
  if (pal.tint) {
    const vig = '<rect width="600" height="380" fill="url(#tj-vig)"/>';
    svg = svg.replace(vig, '<rect width="600" height="380" fill="' + pal.tint + '" opacity=".2"/>' + vig);
  }
  return { svg: svg, css: css };
}

module.exports = { build: build, SCENE_IDS: SCENE_IDS, PERFORMERS: PERFORMERS };
