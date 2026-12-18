// The drawn scene inside the home page tip jar. site.json tipJar.scene picks the room
// (street, coffee or church); tipJar.performer picks who plays in the indoor rooms
// (punk, emo, skater or metal). The street corner has its own busker, so it ignores the performer.

const street = require('./tipjar-scene.js');
const coffee = require('./tipjar-coffee.js');
const church = require('./tipjar-church.js');

const SCENES = { street: street, coffee: coffee, church: church };
const SCENE_IDS = Object.keys(SCENES);
const PERFORMERS = ['punk', 'emo', 'skater', 'metal'];

function build(scene, opts) {
  const id = scene || 'street';
  if (!SCENES[id]) throw new Error('site.json tipJar.scene must be one of ' + SCENE_IDS.join(', ') + ', got: ' + scene);
  return SCENES[id].build(opts);
}

module.exports = { build: build, SCENE_IDS: SCENE_IDS, PERFORMERS: PERFORMERS };
