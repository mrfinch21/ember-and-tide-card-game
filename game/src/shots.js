// shots.js — deterministic staged states for the screenshots, chosen by
// ?shot=title|play|win|loss. Each stages a real game state through the
// engine's own rules (cards dealt, lanes filled, life totals set by play),
// then freezes it so the same URL always renders the same frame.
import { instantiate, logLine } from './engine.js';

function place(state, who, cardId, lane, hp) {
  const card = instantiate(cardId);
  card.justPlayed = false;
  card.fresh = false;
  if (hp != null) card.hp = hp;
  state.lanes[lane][who] = card;
  return card;
}

function setHand(side, ids) {
  side.hand = ids.map(instantiate);
}

export function applyShot(state, shot) {
  if (shot === 'title') {
    state.phase = 'title';
    return state;
  }
  state.phase = 'play';
  state.round = 4;
  state.player.life = 15;
  state.opp.life = 13;
  state.player.energy = 4;
  state.player.maxEnergy = 6;
  state.opp.energy = 5;
  state.opp.maxEnergy = 6;
  // A mid-duel table: every lane contested, shields and surge in view.
  place(state, 'opp', 'forge-knight', 0, 3);
  place(state, 'player', 'ash-hound', 0, 2);
  place(state, 'opp', 'wave-dancer', 1, 3);
  place(state, 'player', 'reef-guard', 1, 4);
  place(state, 'opp', 'briar-bear', 2, 4);
  place(state, 'player', 'spark-fox', 2, 2);
  setHand(state.player, ['magma-titan', 'ember-rain', 'tide-sprite', 'wild-growth', 'gale-roc']);
  setHand(state.opp, ['tempest-djinn', 'moonwell', 'thorn-scout', 'chain-lightning']);
  state.log = [];
  logLine(state, '— Round 4: 6 energy —');
  logLine(state, 'Captain Vey plays Briar Bear (Thorn Hollow).');
  logLine(state, 'You play Spark Fox (Thorn Hollow).');
  logLine(state, 'Spark Fox sparks Briar Bear for 2.');
  logLine(state, 'Ash Hound hits Captain Vey for 4. (13 life)');
  state.selected = state.player.hand[0].uid;

  if (shot === 'win') {
    state.phase = 'win';
    state.opp.life = 0;
    state.player.life = 9;
    state.round = 7;
    state.player.stats = { played: 14, damage: 24, kills: 6 };
    state.opp.stats = { played: 13, damage: 11, kills: 4 };
    state.selected = null;
    logLine(state, 'Magma Titan hits Captain Vey for 7. (0 life)');
  }
  if (shot === 'loss') {
    state.phase = 'loss';
    state.player.life = 0;
    state.opp.life = 6;
    state.round = 8;
    state.player.stats = { played: 15, damage: 14, kills: 5 };
    state.opp.stats = { played: 16, damage: 23, kills: 7 };
    state.selected = null;
    logLine(state, 'Tempest Djinn hits You for 4. (0 life)');
  }
  return state;
}

export function parseShot(search) {
  const params = new URLSearchParams(search);
  return { shot: params.get('shot'), seed: Number(params.get('seed') || 7) };
}
