// render.js — draws the table: Vey's open hand on top, three lanes in the
// middle, your hand along the bottom, life and energy always in sight.
// Cards are DOM, so they slide, flip and snap with CSS transitions.
import { LANES, SUITS } from './cards.js';
import { combatAtk, effectiveCost } from './engine.js';

const SHAPE_PATHS = {
  flame: 'M50 4 C58 26 82 36 82 62 A32 32 0 1 1 18 62 C18 40 38 30 42 14 C47 24 52 28 56 30 C52 20 50 12 50 4 Z',
  wave: 'M4 38 C20 18 36 58 52 38 C68 18 82 52 96 36 L96 58 C82 76 66 40 50 58 C34 76 18 44 4 60 Z M4 72 C20 54 36 90 52 72 C68 54 82 84 96 70 L96 88 C80 102 64 72 48 88 C32 102 16 78 4 90 Z',
  leaf: 'M84 10 C40 14 16 38 14 84 C60 82 84 56 84 10 Z M20 84 C34 58 54 36 78 20 C56 44 38 64 28 86 Z',
  bolt: 'M56 2 L18 56 L44 56 L36 98 L82 40 L54 40 Z',
};

export function suitIcon(suit, size = 44) {
  const s = SUITS[suit];
  return `<svg class="suit-icon" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">`
    + `<path d="${SHAPE_PATHS[s.shape]}" fill="${s.glow}" stroke="${s.deep}" stroke-width="4" stroke-linejoin="round"/></svg>`;
}

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export function cardElement(state, who, card, opts = {}) {
  const suit = SUITS[card.suit];
  const cost = opts.inLane ? card.cost : effectiveCost(state, who, card);
  const discounted = cost < card.cost;
  const node = el(`
    <article class="card suit-${card.suit} ${opts.small ? 'card-small' : ''} ${opts.inLane ? 'card-lane' : ''}"
      style="--suit:${suit.color};--deep:${suit.deep};--glow:${suit.glow}"
      data-uid="${card.uid}" tabindex="${opts.clickable ? '0' : '-1'}"
      aria-label="${card.name}, ${suit.name}, cost ${cost}${card.kind === 'creature' ? `, attack ${card.atk}, health ${card.hp}` : ''}. ${card.text}">
      <header><span class="cost ${discounted ? 'cost-cut' : ''}" title="Energy cost">${cost}</span>
      <span class="card-name">${card.name}</span></header>
      <div class="card-art">${suitIcon(card.suit, opts.small ? 34 : 52)}
        <span class="card-suit">${suit.name}${card.kind === 'spell' ? ' · Spell' : ''}</span></div>
      <p class="card-text">${card.text}</p>
      ${card.kind === 'creature' ? `
      <footer>
        <span class="stat atk" title="Attack">⚔ ${opts.laneIndex != null ? combatAtk(state, who, opts.laneIndex, card) : card.atk}</span>
        ${card.shieldUp ? '<span class="shield-badge" title="Shield up">🛡</span>' : ''}
        <span class="stat hp ${card.hp < card.maxHp ? 'hurt' : ''}" title="Health">♥ ${card.hp}</span>
      </footer>` : '<footer><span class="spell-tag">✦ spell</span></footer>'}
      ${opts.keyHint ? `<span class="key-hint">${opts.keyHint}</span>` : ''}
    </article>`);
  if (opts.selected) node.classList.add('selected');
  if (opts.unaffordable) node.classList.add('unaffordable');
  if (card.justPlayed) node.classList.add('just-played');
  return node;
}

function lifePips(side) {
  const pct = Math.max(0, Math.min(100, (side.life / side.maxLife) * 100));
  return `<div class="life-wrap" title="${side.name}: ${side.life} of ${side.maxLife} life">
    <span class="life-heart">♥</span><span class="life-num">${Math.max(0, side.life)}</span>
    <span class="life-bar"><span style="width:${pct}%"></span></span></div>`;
}

function energyOrbs(side) {
  let orbs = '';
  for (let i = 0; i < side.maxEnergy; i++) {
    orbs += `<span class="orb ${i < side.energy ? 'orb-on' : 'orb-off'}"></span>`;
  }
  return `<div class="energy" title="Energy ${side.energy} of ${side.maxEnergy}">${orbs}
    <span class="energy-num">${side.energy}/${side.maxEnergy}</span></div>`;
}

export function renderTable(root, state, handlers) {
  root.innerHTML = '';
  const board = el('<section class="board"></section>');

  // --- opponent strip: portrait, life, energy, open hand, deck ---
  const oppStrip = el(`
    <div class="strip strip-opp">
      <div class="duellist">
        <div class="portrait portrait-opp" aria-hidden="true">⚓</div>
        <div><div class="duellist-name">Captain Vey</div>${lifePips(state.opp)}${energyOrbs(state.opp)}</div>
      </div>
      <div class="hand hand-opp" aria-label="Captain Vey's hand, face up"></div>
      <div class="deck" title="Cards left in Vey's deck">🎴<span>${state.opp.deck.length}</span></div>
    </div>`);
  const oppHand = oppStrip.querySelector('.hand-opp');
  if (state.opp.hand.length === 0) oppHand.append(el('<span class="empty-hand">hand empty</span>'));
  for (const card of state.opp.hand) {
    oppHand.append(cardElement(state, 'opp', card, {
      small: true,
      unaffordable: effectiveCost(state, 'opp', card) > state.opp.energy,
    }));
  }
  board.append(oppStrip);

  // --- lanes ---
  const lanesRow = el('<div class="lanes"></div>');
  state.lanes.forEach((lane, i) => {
    const laneNode = el(`
      <div class="lane" data-lane="${i}">
        <div class="slot slot-opp"></div>
        <div class="lane-label"><strong>${LANES[i].name}</strong>
          <span>${LANES[i].hint} · key ${'QWE'[i]}</span></div>
        <div class="slot slot-player ${state.selected ? 'slot-target' : ''}"
          role="button" tabindex="0" aria-label="Play selected card into ${LANES[i].name}"></div>
      </div>`);
    const oppSlot = laneNode.querySelector('.slot-opp');
    const playerSlot = laneNode.querySelector('.slot-player');
    if (lane.opp) oppSlot.append(cardElement(state, 'opp', lane.opp, { inLane: true, laneIndex: i }));
    else oppSlot.append(el('<span class="slot-ghost">open lane</span>'));
    if (lane.player) playerSlot.append(cardElement(state, 'player', lane.player, { inLane: true, laneIndex: i }));
    else playerSlot.append(el(`<span class="slot-ghost">${state.selected ? 'click to play here' : 'your lane'}</span>`));
    playerSlot.addEventListener('click', () => handlers.onLane(i));
    playerSlot.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handlers.onLane(i); }
    });
    lanesRow.append(laneNode);
  });
  board.append(lanesRow);

  // --- player strip ---
  const playerStrip = el(`
    <div class="strip strip-player">
      <div class="duellist">
        <div class="portrait portrait-you" aria-hidden="true">🧭</div>
        <div><div class="duellist-name">You</div>${lifePips(state.player)}${energyOrbs(state.player)}</div>
      </div>
      <div class="hand hand-player" aria-label="Your hand"></div>
      <div class="player-actions">
        <div class="deck" title="Cards left in your deck">🎴<span>${state.player.deck.length}</span></div>
        <button id="end-turn" class="end-turn" ${state.phase !== 'play' ? 'disabled' : ''}>
          ${state.phase === 'play' ? 'End Turn ⏎' : state.phase === 'ai' ? 'Vey plays…' : 'Fighting…'}
        </button>
      </div>
    </div>`);
  const hand = playerStrip.querySelector('.hand-player');
  if (state.player.hand.length === 0) hand.append(el('<span class="empty-hand">hand empty — end the turn</span>'));
  state.player.hand.forEach((card, i) => {
    const node = cardElement(state, 'player', card, {
      clickable: true,
      keyHint: i < 8 ? String(i + 1) : '',
      selected: state.selected === card.uid,
      unaffordable: effectiveCost(state, 'player', card) > state.player.energy,
    });
    node.addEventListener('click', () => handlers.onCard(card.uid));
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handlers.onCard(card.uid); }
    });
    hand.append(node);
  });
  playerStrip.querySelector('#end-turn').addEventListener('click', handlers.onEndTurn);
  board.append(playerStrip);
  root.append(board);
}

export function renderLog(root, state, intentText) {
  const lines = state.log.slice(-9);
  root.innerHTML = `
    <h2>Duel log</h2>
    <p class="intent">${intentText}</p>
    <ol class="log-lines">${lines.map((l) => `<li>${l}</li>`).join('')}</ol>
    <div class="controls-help">
      <p><strong>Play:</strong> click a card (or 1–8), then a lane (or Q/W/E).</p>
      <p><strong>Space</strong> end turn · <strong>H</strong> help · <strong>M</strong> mute · <strong>R</strong> rematch</p>
      <p>Resonance: a card costs 1 less if you hold its suit in a lane.</p>
    </div>`;
}

export function floatText(boardRoot, laneIndex, who, text, className) {
  const lane = boardRoot.querySelectorAll('.lane')[laneIndex];
  if (!lane) return;
  const slot = lane.querySelector(who === 'opp' ? '.slot-opp' : '.slot-player');
  const node = el(`<span class="float-text ${className}">${text}</span>`);
  slot.append(node);
  setTimeout(() => node.remove(), 1300);
}
