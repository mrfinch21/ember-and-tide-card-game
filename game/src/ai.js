// ai.js — Captain Vey's brain. Her hand is face-up, so her plan should be
// readable: she takes lethal when she sees it, removes your biggest threat,
// blocks lanes you are pushing, and otherwise plays the most value her
// energy allows. Difficulty changes her life and energy, not her honesty.
import { canPlay, combatAtk, effectiveCost } from './engine.js';

function creatureValue(state, who, laneIndex, card) {
  let value = card.atk * 2 + card.hp;
  if (card.ability === 'shield') value += 2;
  if (card.ability === 'surge') value += 2;
  if (card.ability === 'draw') value += 3;
  if (card.ability === 'drain') value += 2;
  if (card.ability === 'spark') value += 3;
  // Home-current and storm-wild bonuses are real ATK: price them in.
  const probe = { ...card, fresh: true };
  value += (combatAtk(state, who, laneIndex, probe) - card.atk) * 2;
  return value;
}

function scorePlay(state, card, laneIndex) {
  const lane = state.lanes[laneIndex];
  const yours = lane.player;
  const hers = lane.opp;
  const cost = Math.max(1, effectiveCost(state, 'opp', card));
  let score = 0;

  if (card.kind === 'creature') {
    if (hers) return -Infinity;
    score = creatureValue(state, 'opp', laneIndex, card) / cost;
    if (yours) {
      // Blocking: worth more when your creature would hit her life hard,
      // and when her creature trades up (kills yours, survives).
      const incoming = combatAtk(state, 'player', laneIndex, yours);
      score += incoming * 0.9;
      if (card.atk >= yours.hp && card.hp > incoming) score += 4;
      else if (card.atk >= yours.hp) score += 2;
      if (card.ability === 'spark' && yours.hp <= 2) score += 5; // clean removal
    } else {
      score += card.atk * 0.8; // open lane: face damage every round
      if (card.atk >= state.player.life) score += 100; // lethal push
    }
  } else if (card.ability === 'blast') {
    if (yours && yours.hp <= 3) score = 6 + combatAtk(state, 'player', laneIndex, yours);
    else if (!yours && state.player.life <= 2) score = 100; // lethal to face
    else if (yours) score = 2.5;
    else score = 1.2;
    score /= cost;
  } else if (card.ability === 'growth') {
    if (!hers) return -Infinity;
    score = (hers.atk >= state.player.life - 2 ? 30 : 4.5) / cost;
  } else if (card.ability === 'mend') {
    const hurt = state.opp.maxLife - state.opp.life;
    score = hurt >= 6 ? 5 : hurt >= 3 ? 2.5 : 0.4;
    score /= cost;
  }
  return score;
}

// One decision at a time, so the UI can animate her plays card by card and
// the player can follow the reasoning in the log.
export function chooseAiPlay(state) {
  let best = null;
  for (const card of state.opp.hand) {
    for (let lane = 0; lane < 3; lane++) {
      if (canPlay(state, 'opp', card, lane)) continue;
      const score = scorePlay(state, card, lane);
      if (score === -Infinity) continue;
      // Tiny seeded jitter breaks ties without making her random.
      const jitter = state.rng() * 0.15;
      if (!best || score + jitter > best.score) {
        best = { uid: card.uid, lane, score: score + jitter, card };
      }
    }
  }
  // She holds a truly weak play rather than waste it (a mend at full life).
  if (best && best.score < 0.55) return null;
  return best;
}

export function aiIntentText(state) {
  const affordable = state.opp.hand.filter(
    (c) => effectiveCost(state, 'opp', c) <= state.opp.energy,
  );
  if (affordable.length === 0) return 'Vey cannot afford any card in her hand.';
  const names = affordable.map((c) => c.name).join(', ');
  return `Vey can afford: ${names}. Watch the lanes you left open.`;
}
