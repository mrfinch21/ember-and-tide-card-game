// cards.js — the four Currents and every card in Ember & Tide.
// A card is told apart by colour AND shape: Ember is a red flame, Tide a
// blue wave, Grove a green leaf, Storm a violet bolt. Costs are the orb in
// the corner; creatures fight with ATK (sword) against HP (heart).

export const SUITS = {
  ember: { name: 'Ember', color: '#e5482e', deep: '#7c1d0e', glow: '#ffb199', shape: 'flame' },
  tide:  { name: 'Tide',  color: '#1f7fd1', deep: '#0d3f6e', glow: '#a8dcff', shape: 'wave' },
  grove: { name: 'Grove', color: '#2e9e4f', deep: '#14532a', glow: '#b6f0c4', shape: 'leaf' },
  storm: { name: 'Storm', color: '#8b46d6', deep: '#43156e', glow: '#dec2ff', shape: 'bolt' },
};

// ability: shield | surge | drain | spark | draw | mend | blast | growth | none
//  shield — the first damage this creature takes is prevented
//  surge  — +2 ATK in its first combat
//  drain  — heal your life by 2 when played
//  spark  — deal 2 to the enemy creature opposite (or 2 to their life)
//  draw   — draw a card when played
//  mend   — spell: heal your life 4 and your creatures 2
//  blast  — spell: deal 3 to an enemy creature, or 2 to their life
//  growth — spell: a friendly creature gains +2 ATK and +2 HP
export const CARD_POOL = [
  { id: 'cinder-imp',    name: 'Cinder Imp',    suit: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, ability: 'surge',  text: 'Surge: +2 ATK first fight.' },
  { id: 'ash-hound',     name: 'Ash Hound',     suit: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, ability: 'none',   text: 'Runs straight at the gate.' },
  { id: 'forge-knight',  name: 'Forge Knight',  suit: 'ember', kind: 'creature', cost: 3, atk: 3, hp: 4, ability: 'shield', text: 'Shield: first hit prevented.' },
  { id: 'magma-titan',   name: 'Magma Titan',   suit: 'ember', kind: 'creature', cost: 5, atk: 6, hp: 6, ability: 'none',   text: 'The table shakes when it lands.' },
  { id: 'ember-rain',    name: 'Ember Rain',    suit: 'ember', kind: 'spell',    cost: 2, atk: 0, hp: 0, ability: 'blast',  text: 'Blast: 3 to a foe, or 2 to life.' },

  { id: 'tide-sprite',   name: 'Tide Sprite',   suit: 'tide',  kind: 'creature', cost: 1, atk: 1, hp: 2, ability: 'draw',   text: 'Draw a card when played.' },
  { id: 'reef-guard',    name: 'Reef Guard',    suit: 'tide',  kind: 'creature', cost: 2, atk: 1, hp: 5, ability: 'shield', text: 'Shield: first hit prevented.' },
  { id: 'wave-dancer',   name: 'Wave Dancer',   suit: 'tide',  kind: 'creature', cost: 3, atk: 4, hp: 3, ability: 'drain',  text: 'Drain: heal 2 when played.' },
  { id: 'abyss-whale',   name: 'Abyss Whale',   suit: 'tide',  kind: 'creature', cost: 5, atk: 5, hp: 8, ability: 'drain',  text: 'Drain: heal 2 when played.' },
  { id: 'moonwell',      name: 'Moonwell',      suit: 'tide',  kind: 'spell',    cost: 2, atk: 0, hp: 0, ability: 'mend',   text: 'Mend: heal life 4, creatures 2.' },

  { id: 'thorn-scout',   name: 'Thorn Scout',   suit: 'grove', kind: 'creature', cost: 1, atk: 2, hp: 2, ability: 'none',   text: 'First through the hedge.' },
  { id: 'briar-bear',    name: 'Briar Bear',    suit: 'grove', kind: 'creature', cost: 3, atk: 4, hp: 5, ability: 'none',   text: 'All thorns, no mercy.' },
  { id: 'elder-oak',     name: 'Elder Oak',     suit: 'grove', kind: 'creature', cost: 4, atk: 3, hp: 8, ability: 'drain',  text: 'Drain: heal 2 when played.' },
  { id: 'wild-growth',   name: 'Wild Growth',   suit: 'grove', kind: 'spell',    cost: 1, atk: 0, hp: 0, ability: 'growth', text: 'Growth: a friend gains +2/+2.' },
  { id: 'spore-druid',   name: 'Spore Druid',   suit: 'grove', kind: 'creature', cost: 2, atk: 2, hp: 3, ability: 'draw',   text: 'Draw a card when played.' },

  { id: 'spark-fox',     name: 'Spark Fox',     suit: 'storm', kind: 'creature', cost: 2, atk: 2, hp: 2, ability: 'spark',  text: 'Spark: 2 to the foe opposite.' },
  { id: 'gale-roc',      name: 'Gale Roc',      suit: 'storm', kind: 'creature', cost: 3, atk: 5, hp: 3, ability: 'surge',  text: 'Surge: +2 ATK first fight.' },
  { id: 'tempest-djinn', name: 'Tempest Djinn', suit: 'storm', kind: 'creature', cost: 4, atk: 4, hp: 5, ability: 'spark',  text: 'Spark: 2 to the foe opposite.' },
  { id: 'chain-lightning', name: 'Chain Lightning', suit: 'storm', kind: 'spell', cost: 3, atk: 0, hp: 0, ability: 'blast', text: 'Blast: 3 to a foe, or 2 to life.' },
];

export const CARD_BY_ID = Object.fromEntries(CARD_POOL.map((c) => [c.id, c]));

// Each duellist brings the same 24-card deck: every card once, plus a second
// copy of the cheap creatures so early rounds always have a play.
export function deckRecipe() {
  const ids = CARD_POOL.map((c) => c.id);
  const extra = CARD_POOL.filter((c) => c.kind === 'creature' && c.cost <= 2).map((c) => c.id);
  return [...ids, ...extra].slice(0, 24);
}

// The three lanes. A creature whose suit matches its lane fights at +1 ATK
// ("home current"); Storm creatures are wild and take the bonus in any lane
// whose opposite slot is occupied — they feed on a fight already joined.
export const LANES = [
  { name: 'Cinder Steps', suit: 'ember', hint: 'Ember +1 ATK' },
  { name: 'Moonpool',     suit: 'tide',  hint: 'Tide +1 ATK' },
  { name: 'Thorn Hollow', suit: 'grove', hint: 'Grove +1 ATK' },
];
