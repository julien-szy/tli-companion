// scripts/seed-icons-tlidb.js : les icônes de nos objets (app et site) suivent celles de tlidb.
// Signalé par un joueur : Sinful Plunder Compass (Artifact) et Transgression Plunder Compass avaient leurs icônes inversées.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { tlidbIcons, iconFixes } = require('../scripts/seed-icons-tlidb');

const CDN = 'https://cdn.tlidb.com/UI/Textures/Common/Icon/Compass/128/';
const icons = new Map([
  ['Red', CDN + 'UI_Compass_IIQ_3_1_Icon_128.webp'],
  ['Blue', CDN + 'UI_Compass_IIQ_3_2_Icon_128.webp'],
  ['Moved', 'https://cdn.tlidb.com/UIV2/Common/x_112.webp'],
]);
const fixes = iconFixes([
  { id: 1, name: 'Red', img: CDN + 'UI_Compass_IIQ_3_2_Icon_128.webp' }, // inversées
  { id: 2, name: 'Blue', img: CDN + 'UI_Compass_IIQ_3_1_Icon_128.webp' },
  { id: 3, name: 'Moved', img: 'https://cdn.tlidb.com/UI/Textures/Common/x_112.webp' }, // même fichier, autre dossier : laissé
  { id: 4, name: 'Red', img: 'https://tlicompanion.com/icons/items/4.webp' }, // icône choisie à la main : laissée
  { id: 5, name: 'Unknown', img: CDN + 'a.webp' },
], icons);
assert.deepStrictEqual(fixes.map((x) => [x.id, x.to.split('/').pop()]), [['1', 'UI_Compass_IIQ_3_1_Icon_128.webp'], ['2', 'UI_Compass_IIQ_3_2_Icon_128.webp']]);

// Données réelles : plus aucun écart avec tlidb, et les deux boussoles du signalement ont la bonne image.
const real = tlidbIcons();
const root = path.join(__dirname, '..');
const seed = JSON.parse(fs.readFileSync(path.join(root, 'data', 'items_seed_en.json'), 'utf8')).items;
const goods = JSON.parse(fs.readFileSync(path.join(root, 'server', 'goods_seed.json'), 'utf8')).items;
for (const list of [seed, goods]) {
  const bad = iconFixes(list.map((x) => ({ id: x.id, name: x.name_en, img: x.img })), real);
  assert.deepStrictEqual(bad.map((x) => `${x.id} ${x.name}`), []);
}
const img = (id) => seed.find((x) => String(x.id) === id).img.split('/').pop();
assert.strictEqual(img('10002'), 'UI_Compass_IIQ_3_2_Icon_128.webp'); // Sinful Plunder Compass (Artifact) : bleue
assert.strictEqual(img('10003'), 'UI_Compass_IIQ_3_1_Icon_128.webp'); // Transgression Plunder Compass : rouge
console.log('seed-icons OK');
