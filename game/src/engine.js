// engine.js — the rules of Ember & Tide, with no DOM in sight.
// Two duellists, three lanes, open hands: you can see Captain Vey's cards,
// and she can see yours, so every play is a decision you can read and
// counter. Play creatures into lanes and spells at lanes; when both sides
// are done the lanes fight at once — ATK against the creature opposite, or
// straight into the other life total when the lane is open.
import { CARD_BY_ID, LANES, deckRecipe } from './cards.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextUid = 1;
export function instantiate(cardId) {
  const base = CARD_BY_ID[cardId];
  return {
    uid: nextUid++, id: base.id, name: base.name, suit: base.suit,
    kind: base.kind, cost: base.cost, atk: base.atk, hp: base.hp,
    maxHp: base.hp, ability: base.ability, text: base.text,
    shieldUp: base.ability === 'shield', fresh: true, justPlayed: false,
  };
}

function shuffledDeck(rng) {
  const ids = deckRecipe();
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.map(instantiate);
}

function makeSide(name, life, rng) {
  return {
    name, life, maxLife: life, energy: 0, maxEnergy: 0,
    hand: [], deck: shuffledDeck(rng), fatigue: 0,
    stats: { played: 0, damage: 0, kills: 0 },
  };
}

// Vey plays second and counters with full information, so the player
// compensates with 22 life and a six-card opening hand (simulated: a
// heuristic player then wins roughly half of Standard duels).
export const DIFFICULTIES = {
  casual:   { label: 'Casual',   oppLife: 15, oppEnergyBonus: 0, blurb: 'You 22 life vs Vey 15 — learn the currents.' },
  standard: { label: 'Standard', oppLife: 18, oppEnergyBonus: 0, blurb: 'You 22 life vs Vey 18, but she counters second.' },
  ruthless: { label: 'Ruthless', oppLife: 22, oppEnergyBonus: 1, blurb: 'Vey at 22 life with +1 energy. Good luck.' },
};

export function newGame(seed = 7, difficulty = 'standard') {
  const rng = makeRng(seed);
  const diff = DIFFICULTIES[difficulty] ?? DIFFICULTIES.standard;
  const state = {
    phase: 'title', // title | play | ai | combat | win | loss
    difficulty, seed, rng,
    round: 1,
    player: makeSide('You', 22, rng),
    opp: makeSide('Captain Vey', diff.oppLife, rng),
    lanes: LANES.map(() => ({ player: null, opp: null })),
    selected: null, // uid of the hand card the player picked
    log: [],
    banner: '',
    lastEvents: [],
  };
  for (let i = 0; i < 6; i++) drawCard(state, 'player');
  for (let i = 0; i < 5; i++) drawCard(state, 'opp');
  startRound(state, true);
  return state;
}

export function sideOf(state, who) { return who === 'player' ? state.player : state.opp; }
export function foeOf(who) { return who === 'player' ? 'opp' : 'player'; }

export function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

export function drawCard(state, who) {
  const side = sideOf(state, who);
  if (side.deck.length === 0) {
    side.fatigue += 1;
    side.life -= side.fatigue;
    logLine(state, `${side.name} is out of cards — fatigue ${side.fatigue}!`);
    return null;
  }
  if (side.hand.length >= 8) { logLine(state, `${side.name}'s hand is full.`); return null; }
  const card = side.deck.pop();
  side.hand.push(card);
  return card;
}

// Resonance: a card costs 1 less when you already hold a lane with its suit.
// This is the combo engine — holding a lane makes the next same-suit card
// cheap, so breaking a lane also breaks the discount.
export function effectiveCost(state, who, card) {
  const resonates = state.lanes.some((lane) => lane[who] && lane[who].suit === card.suit);
  return Math.max(0, card.cost - (resonates ? 1 : 0));
}

export function laneBonus(state, who, laneIndex, card) {
  if (!card) return 0;
  if (LANES[laneIndex].suit === card.suit) return 1;
  if (card.suit === 'storm' && state.lanes[laneIndex][foeOf(who)]) return 1;
  return 0;
}

export function combatAtk(state, who, laneIndex, card) {
  let atk = card.atk + laneBonus(state, who, laneIndex, card);
  if (card.ability === 'surge' && card.fresh) atk += 2;
  return atk;
}

export function canPlay(state, who, card, laneIndex) {
  const side = sideOf(state, who);
  if (effectiveCost(state, who, card) > side.energy) return 'Not enough energy';
  if (card.kind === 'creature' && state.lanes[laneIndex][who]) return 'Lane occupied';
  if (card.ability === 'growth' && !state.lanes[laneIndex][who]) return 'Growth needs a friendly creature';
  return null;
}

// Play a hand card into / at a lane. Returns an event list for animation,
// or { error } when the play is illegal.
export function playCard(state, who, uid, laneIndex) {
  const side = sideOf(state, who);
  const foe = sideOf(state, foeOf(who));
  const index = side.hand.findIndex((c) => c.uid === uid);
  if (index === -1) return { error: 'Card not in hand' };
  const card = side.hand[index];
  const problem = canPlay(state, who, card, laneIndex);
  if (problem) return { error: problem };

  side.energy -= effectiveCost(state, who, card);
  side.hand.splice(index, 1);
  side.stats.played += 1;
  const events = [{ type: 'play', who, lane: laneIndex, card }];
  logLine(state, `${side.name} plays ${card.name} (${LANES[laneIndex].name}).`);

  if (card.kind === 'creature') {
    card.justPlayed = true;
    state.lanes[laneIndex][who] = card;
  }
  applyOnPlay(state, who, card, laneIndex, events);
  checkEnd(state);
  return { events, foe };
}

function damageCreature(state, ownerWho, laneIndex, amount, events, sourceName) {
  const lane = state.lanes[laneIndex];
  const target = lane[ownerWho];
  if (!target || amount <= 0) return;
  if (target.shieldUp) {
    target.shieldUp = false;
    events.push({ type: 'shield', who: ownerWho, lane: laneIndex, card: target });
    logLine(state, `${target.name}'s shield eats the hit.`);
    return;
  }
  target.hp -= amount;
  events.push({ type: 'hit', who: ownerWho, lane: laneIndex, card: target, amount });
  if (target.hp <= 0) {
    lane[ownerWho] = null;
    sideOf(state, foeOf(ownerWho)).stats.kills += 1;
    events.push({ type: 'death', who: ownerWho, lane: laneIndex, card: target });
    logLine(state, `${target.name} falls${sourceName ? ` to ${sourceName}` : ''}.`);
  }
}

function damageLife(state, who, amount, events, sourceName) {
  const side = sideOf(state, who);
  side.life -= amount;
  sideOf(state, foeOf(who)).stats.damage += amount;
  events.push({ type: 'life', who, amount });
  logLine(state, `${sourceName ?? 'A blow'} hits ${side.name} for ${amount}. (${Math.max(0, side.life)} life)`);
}

function applyOnPlay(state, who, card, laneIndex, events) {
  const side = sideOf(state, who);
  const foeWho = foeOf(who);
  switch (card.ability) {
    case 'drain':
      side.life = Math.min(side.maxLife, side.life + 2);
      events.push({ type: 'heal', who, amount: 2 });
      logLine(state, `${card.name} drains — ${side.name} heals 2.`);
      break;
    case 'draw': {
      const drawn = drawCard(state, who);
      if (drawn) logLine(state, `${side.name} draws a card.`);
      break;
    }
    case 'spark':
      if (state.lanes[laneIndex][foeWho]) damageCreature(state, foeWho, laneIndex, 2, events, card.name);
      else damageLife(state, foeWho, 2, events, card.name);
      break;
    case 'blast':
      if (state.lanes[laneIndex][foeWho]) damageCreature(state, foeWho, laneIndex, 3, events, card.name);
      else damageLife(state, foeWho, 2, events, card.name);
      break;
    case 'mend':
      side.life = Math.min(side.maxLife, side.life + 4);
      for (const lane of state.lanes) {
        const c = lane[who];
        if (c) c.hp = Math.min(c.maxHp, c.hp + 2);
      }
      events.push({ type: 'heal', who, amount: 4 });
      logLine(state, `Moonwell mends ${side.name}: +4 life, creatures +2 HP.`);
      break;
    case 'growth': {
      const c = state.lanes[laneIndex][who];
      if (c) {
        c.atk += 2; c.hp += 2; c.maxHp += 2;
        events.push({ type: 'buff', who, lane: laneIndex, card: c });
        logLine(state, `${c.name} grows to ${c.atk}/${c.hp}.`);
      }
      break;
    }
    default:
      break;
  }
}

// All three lanes fight at once. Damage is simultaneous, so a creature that
// dies this combat still lands its blow — trades are honest.
export function resolveCombat(state) {
  const events = [];
  const blows = [];
  state.lanes.forEach((lane, i) => {
    for (const who of ['player', 'opp']) {
      const card = lane[who];
      if (!card) continue;
      blows.push({ who, lane: i, card, atk: combatAtk(state, who, i, card) });
    }
  });
  for (const blow of blows) {
    const foeWho = foeOf(blow.who);
    if (state.lanes[blow.lane][foeWho]) {
      damageCreature(state, foeWho, blow.lane, blow.atk, events, blow.card.name);
    } else if (blow.atk > 0) {
      damageLife(state, foeWho, blow.atk, events, blow.card.name);
    }
    blow.card.fresh = false;
    blow.card.justPlayed = false;
  }
  checkEnd(state);
  return events;
}

export function startRound(state, first = false) {
  const energy = Math.min(2 + state.round, 8);
  state.player.maxEnergy = energy;
  state.player.energy = energy;
  const bonus = (DIFFICULTIES[state.difficulty]?.oppEnergyBonus) ?? 0;
  state.opp.maxEnergy = energy + bonus;
  state.opp.energy = energy + bonus;
  if (!first) {
    drawCard(state, 'player');
    drawCard(state, 'opp');
  }
  state.banner = `Round ${state.round}`;
  logLine(state, `— Round ${state.round}: ${energy} energy —`);
}

export function endRound(state) {
  state.round += 1;
  startRound(state);
  checkEnd(state);
}

export function checkEnd(state) {
  if (state.phase === 'win' || state.phase === 'loss') return state.phase;
  if (state.opp.life <= 0 && state.player.life > 0) state.phase = 'win';
  else if (state.player.life <= 0) state.phase = 'loss';
  return state.phase;
}
