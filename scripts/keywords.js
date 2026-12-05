#!/usr/bin/env node
// Mots-clés du jeu pour la visionneuse de builds (/b, /v) : définitions des infobulles du jeu (table « Hyperlink » de la
// page Tip), lues dans notre copie locale (data/tlidb-mirror/{en,cn}/pages/Tip.html.gz, comme scripts/tlidb-sections.js),
// sans requête réseau. Les pages en et cn ont les mêmes lignes dans le même ordre (même lien par ligne) : la définition
// chinoise est celle de la même ligne.
//
//   node scripts/keywords.js      écrit server/public/keywords.json
//
// Seuls les termes de TERMS sont gardés : des mécaniques (états, altérations, bénédictions, seuils de vie…), pas des noms
// de compétences ou de talents, qui sont aussi dans la table. Un nom qui a plusieurs définitions prend celle qui contient
// `pick`. `alt` : autres formes à souligner (pluriel, participe) avec la même définition.
// Données du jeu (© XD Inc.) : fichier du site, jamais dans l'API CC0.
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const MIRROR = process.env.TLIDB_MIRROR || path.join(__dirname, '..', 'data', 'tlidb-mirror'); // autre copie : TLIDB_MIRROR=<dossier>
const OUT = path.join(__dirname, '..', 'server', 'public', 'keywords.json');

const TERMS = [
  // Altérations
  { k: 'Ailment', alt: ['Ailments'] },
  { k: 'Elemental Ailment', alt: ['Elemental Ailments'] },
  { k: 'Ailment Damage' },
  { k: 'Ignite', alt: ['Ignited'] },
  { k: 'Frostbite', pick: 'Frostbite is an Ailment' },
  { k: 'Freeze', alt: ['Frozen'] },
  { k: 'Numbed' },
  { k: 'Trauma' },
  { k: 'Wilt' },
  { k: 'Crowd Control Effects', alt: ['Crowd Control Effect', 'Crowd Control'] },
  { k: 'Frail' },
  { k: 'Weaken' },
  { k: 'Slow' },
  { k: 'Blind', pick: 'chance to miss', alt: ['Blinding', 'Blinded'] },
  { k: 'Paralysis' },
  { k: 'Taunt' },
  { k: 'Knockback' },
  { k: 'Infiltration', alt: ['Infiltrations'] },
  { k: 'Cold Infiltration', pick: 'Cold Damage taken' },
  { k: 'Fire Infiltration' },
  { k: 'Lightning Infiltration' },
  { k: 'Desecration' },
  { k: 'Condensed Frost' },
  { k: 'Ill Omen' },
  { k: 'Intimidated' },
  { k: 'Root', alt: ['Rooted'] },
  { k: 'Severe Injury' },
  // Malédictions
  { k: 'Timid' },
  { k: 'Biting Cold' },
  { k: 'Corruption' },
  { k: 'Vulnerability' },
  { k: 'Entangled Pain' },
  { k: 'Ominous' },
  // Dégâts sur la durée
  { k: 'Affliction', pick: 'Affliction inflicted per second is not 0' },
  { k: 'Torment' },
  { k: 'Reaping', alt: ['Reap', 'Reaps', 'Reaped'] },
  { k: 'Deterioration' },
  { k: 'Obliterate' },
  // Bénédictions et états
  { k: 'Blessing', pick: 'Includes Focus Blessing', alt: ['Blessings'] },
  { k: 'Focus Blessing', alt: ['Focus Blessings'] },
  { k: 'Agility Blessing', alt: ['Agility Blessings'] },
  { k: 'Tenacity Blessing', alt: ['Tenacity Blessings'] },
  { k: 'Fervor rating', alt: ['Fervor Rating', 'Fervor'] },
  { k: 'Blur' },
  { k: 'Blur Rating' },
  { k: 'Barrier', pick: 'Gains a Shield', alt: ['Barriers'] },
  { k: 'Deflection' },
  { k: 'Fortitude' },
  { k: 'Attack Aggression' },
  { k: 'Spell Aggression', pick: 'Additionally increases Cast Speed' },
  { k: 'Injury Buffer' },
  { k: 'Lucky' },
  { k: 'Unlucky' },
  { k: 'Double Damage' },
  // Mécaniques de compétences
  { k: 'Spell Burst' },
  { k: 'Multistrike', alt: ['Multistrikes'] },
  { k: 'Multistrike Count' },
  { k: 'Steep Strike', alt: ['Steep Strikes'] },
  { k: 'Terra Charge', alt: ['Terra Charges'] },
  { k: 'Demolisher Charge', alt: ['Demolisher Charges'] },
  { k: 'Tangle', alt: ['Tangles'] },
  { k: 'Split', alt: ['Splits'] },
  { k: 'Jump', pick: 'Upon hitting a target', alt: ['Jumps'] },
  { k: 'Penetrate', alt: ['Penetrates'] },
  { k: 'Recall' },
  { k: 'Reload', pick: 'Projectile Skills consume ammo' },
  { k: 'Projectile Size' },
  { k: 'Rage' },
  { k: 'Berserk' },
  // Conditions, seuils et définitions
  { k: 'Elite', alt: ['Elites'] },
  { k: 'Nearby' },
  { k: 'Proximity' },
  { k: 'Low Life' },
  { k: 'Full Life' },
  { k: 'Low Mana' },
  { k: 'Full Mana' },
  { k: 'Sealed Mana' },
  { k: 'Life Regain' },
  { k: 'Defense' },
  { k: 'All Stats' },
  { k: 'Block Ratio' },
  { k: 'Armor Effective Rate' },
  { k: 'Main-Hand Weapon', alt: ['Main-Hand Weapons'] },
  { k: 'Off-Hand Weapon', alt: ['Off-Hand Weapons'] },
  { k: 'Dual Wielding' },
  { k: 'Unarmed' },
  { k: 'Fatal Damage' },
];

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', times: '×' };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m));
const text = (h) => decode(String(h).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
  .split('\n').map((l) => l.replace(/[ \t\r]+/g, ' ').trim()).filter(Boolean).join('\n');

// Lignes [lien, nom, définition] de l'onglet Hyperlink d'une langue.
function hyperlinks(lang) {
  const html = zlib.gunzipSync(fs.readFileSync(path.join(MIRROR, lang, 'pages', 'Tip.html.gz'))).toString('utf8');
  const at = html.indexOf('id="Hyperlink"');
  if (at < 0) throw new Error(`${lang}: onglet Hyperlink absent`);
  const body = html.slice(at, html.indexOf('</tbody>', at));
  const rows = [];
  for (const m of body.matchAll(/<tr><td><a href="([^"]*)">([\s\S]*?)<\/a><\/td><td>([\s\S]*?)<\/td><\/tr>/g)) rows.push([decode(m[1]), text(m[2]), text(m[3])]);
  return rows;
}

const en = hyperlinks('en');
const cn = hyperlinks('cn');
if (en.length !== cn.length || en.some((r, i) => r[0] !== cn[i][0])) throw new Error(`pages en (${en.length}) et cn (${cn.length}) pas alignées`);

const out = [];
const missing = [];
for (const t of TERMS) {
  const idx = en.map((r, i) => (r[1] === t.k && r[2] ? i : -1)).filter((i) => i >= 0);
  const i = t.pick ? idx.find((j) => en[j][2].includes(t.pick)) : idx[0];
  if (i == null) { missing.push(t.k); continue; }
  const e = { k: t.k, en: en[i][2] };
  if (t.alt) e.alt = t.alt;
  if (cn[i][2]) { e.zh = cn[i][2]; e.zhk = cn[i][1]; }
  out.push(e);
}
if (missing.length) console.warn('sans définition :', missing.join(', '));
fs.writeFileSync(OUT, JSON.stringify({ terms: out }) + '\n');
console.log(`${out.length} mots-clés -> ${path.relative(process.cwd(), OUT)}`);
