// main.js — Ember & Tide: an open-hand card duel against Captain Vey.
// Wires the engine, Vey's AI, the table renderer, sound and keyboard
// together, and runs the title / help / win / loss screens.
import { DIFFICULTIES, endRound, newGame, playCard, resolveCombat } from './engine.js';
import { aiIntentText, chooseAiPlay } from './ai.js';
import { floatText, renderLog, renderTable, suitIcon } from './render.js';
import { bindKeyboard } from './input.js';
import { applyShot, parseShot } from './shots.js';
import {
  healSound, hitSound, isMuted, lossSound, playCardSound,
  setMuted, shieldSound, turnSound, winSound,
} from './audio.js';

const tableRoot = document.getElementById('table');
const logRoot = document.getElementById('side');
const overlayRoot = document.getElementById('overlay');
const bannerRoot = document.getElementById('banner');
const statusRoot = document.getElementById('status');

const { shot, seed } = parseShot(window.location.search);
let difficulty = 'standard';
let state = newGame(seed, difficulty);
if (shot) applyShot(state, shot);
let helpOpen = false;
let busy = false;

function announce(text) { statusRoot.textContent = text; }

function showBanner(text) {
  bannerRoot.textContent = text;
  bannerRoot.classList.remove('banner-show');
  void bannerRoot.offsetWidth; // restart the CSS animation
  bannerRoot.classList.add('banner-show');
}

function render() {
  renderTable(tableRoot, state, handlers);
  renderLog(logRoot, state, aiIntentText(state));
  renderOverlay();
}

function statsLine(side) {
  return `${side.stats.played} cards played · ${side.stats.damage} damage dealt · ${side.stats.kills} creatures felled`;
}

function renderOverlay() {
  if (helpOpen) {
    overlayRoot.innerHTML = `
      <div class="panel panel-help" role="dialog" aria-label="How to play">
        <h1>How to play</h1>
        <p>An <strong>open-hand duel</strong>: Captain Vey's cards are face-up,
        and yours are too. Read her hand, then counter it.</p>
        <ul>
          <li><strong>Play</strong> creatures into the 3 lanes and spells at a lane.
            Click a card (or 1–8), then a lane (or Q/W/E).</li>
          <li><strong>Energy</strong> refills and grows each round (3 → 8).
            A card costs 1 less (<em>Resonance</em>) if you hold its suit in a lane.</li>
          <li><strong>Lanes fight</strong> after Vey plays: ⚔ ATK hits the creature
            opposite, or the life total ♥ if the lane is open. Damage is simultaneous.</li>
          <li><strong>Home current:</strong> Ember/Tide/Grove creatures get +1 ATK in
            their lane; Storm gets +1 in a contested lane.</li>
          <li><strong>Keywords:</strong> Shield blocks the first hit · Surge +2 ATK in
            the first fight · Spark 2 to the foe opposite · Drain heals 2 · Draw draws.</li>
          <li>First life total to <strong>0</strong> loses. Empty decks fatigue.</li>
        </ul>
        <button class="big-button" id="close-help">Back to the duel (H)</button>
      </div>`;
    document.getElementById('close-help').addEventListener('click', () => { helpOpen = false; render(); });
    overlayRoot.classList.add('overlay-on');
    return;
  }

  if (state.phase === 'title') {
    const suitCards = ['ember', 'tide', 'grove', 'storm'].map((suit, i) => `
      <div class="fan-card suit-${suit}" style="--tilt:${(i - 1.5) * 7}deg">
        ${suitIcon(suit, 54)}<span>${suit[0].toUpperCase() + suit.slice(1)}</span>
      </div>`).join('');
    const diffButtons = Object.entries(DIFFICULTIES).map(([key, d]) => `
      <button class="diff-button ${difficulty === key ? 'diff-on' : ''}" data-diff="${key}"
        title="${d.blurb}">${d.label}</button>`).join('');
    overlayRoot.innerHTML = `
      <div class="panel panel-title" role="dialog" aria-label="Ember and Tide title screen">
        <p class="kicker">An open-hand card duel</p>
        <h1 class="game-title">Ember <span>&amp;</span> Tide</h1>
        <p class="subtitle">Duel of the Four Currents — out-read Captain Vey
          across three lanes. Her hand is face-up. So is yours.</p>
        <div class="fan">${suitCards}</div>
        <div class="diff-row" role="group" aria-label="Difficulty">${diffButtons}</div>
        <p class="diff-blurb">${DIFFICULTIES[difficulty].blurb}</p>
        <button class="big-button" id="start-duel">⚔ Start the duel (Enter)</button>
        <p class="title-controls">Mouse or keys 1–8 + Q/W/E · Space ends turn · H help</p>
      </div>`;
    overlayRoot.querySelectorAll('.diff-button').forEach((b) => {
      b.addEventListener('click', () => { difficulty = b.dataset.diff; render(); });
    });
    document.getElementById('start-duel').addEventListener('click', startDuel);
    overlayRoot.classList.add('overlay-on');
    return;
  }

  if (state.phase === 'win' || state.phase === 'loss') {
    const won = state.phase === 'win';
    overlayRoot.innerHTML = `
      <div class="panel ${won ? 'panel-win' : 'panel-loss'}" role="dialog"
        aria-label="${won ? 'Victory' : 'Defeat'} screen">
        <p class="kicker">${won ? 'The currents bow to you' : 'The tide takes another'}</p>
        <h1 class="end-title">${won ? '🏆 VICTORY' : '💀 DEFEAT'}</h1>
        <p class="subtitle">${won
          ? `Captain Vey's life hits 0 in round ${state.round}. The harbour is yours.`
          : `Your life hits 0 in round ${state.round}. Vey tips her hat: “Read my hand closer.”`}</p>
        <div class="end-stats">
          <p><strong>You</strong> — ♥ ${Math.max(0, state.player.life)} · ${statsLine(state.player)}</p>
          <p><strong>Captain Vey</strong> — ♥ ${Math.max(0, state.opp.life)} · ${statsLine(state.opp)}</p>
        </div>
        <button class="big-button" id="rematch">↻ Rematch (R)</button>
        <button class="ghost-button" id="to-title">Title screen</button>
      </div>`;
    document.getElementById('rematch').addEventListener('click', rematch);
    document.getElementById('to-title').addEventListener('click', () => {
      state = newGame(seed, difficulty);
      render();
    });
    overlayRoot.classList.add('overlay-on');
    return;
  }

  overlayRoot.innerHTML = '';
  overlayRoot.classList.remove('overlay-on');
}

function startDuel() {
  state = newGame(seed + Math.floor(Math.random() * 100000), difficulty);
  state.phase = 'play';
  helpOpen = false;
  render();
  showBanner('Round 1 — your move');
  announce('Duel started. Pick a card, then a lane.');
  turnSound();
}

function rematch() {
  if (state.phase === 'title') return;
  startDuel();
}

function animateEvents(events) {
  for (const ev of events ?? []) {
    if (ev.type === 'hit') {
      floatText(tableRoot, ev.lane, ev.who, `-${ev.amount}`, 'float-hit');
      hitSound(ev.amount >= 4);
    } else if (ev.type === 'death') {
      floatText(tableRoot, ev.lane, ev.who, '✕', 'float-death');
    } else if (ev.type === 'shield') {
      floatText(tableRoot, ev.lane, ev.who, '🛡 blocked', 'float-shield');
      shieldSound();
    } else if (ev.type === 'life') {
      showBanner(`${ev.who === 'opp' ? 'Captain Vey' : 'You'} take ${ev.amount}!`);
      hitSound(true);
    } else if (ev.type === 'heal') {
      healSound();
    } else if (ev.type === 'play') {
      playCardSound(ev.card.suit);
    }
  }
}

function finishIfEnded() {
  if (state.phase === 'win') { winSound(); announce('Victory!'); }
  if (state.phase === 'loss') { lossSound(); announce('Defeat.'); }
  render();
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function runAiThenCombat() {
  busy = true;
  state.phase = 'ai';
  state.selected = null;
  render();
  await wait(650);
  // Vey plays one card at a time so her plan is easy to follow.
  for (let guard = 0; guard < 8; guard++) {
    const choice = chooseAiPlay(state);
    if (!choice) break;
    const result = playCard(state, 'opp', choice.uid, choice.lane);
    if (result.error) break;
    render();
    animateEvents(result.events);
    announce(`Captain Vey plays ${choice.card.name}.`);
    await wait(750);
    if (state.phase === 'win' || state.phase === 'loss') { busy = false; finishIfEnded(); return; }
  }
  state.phase = 'combat';
  showBanner('⚔ Lanes fight!');
  render();
  await wait(700);
  const events = resolveCombat(state);
  render();
  animateEvents(events);
  await wait(1100);
  busy = false;
  if (state.phase === 'win' || state.phase === 'loss') { finishIfEnded(); return; }
  endRound(state);
  if (state.phase === 'win' || state.phase === 'loss') { finishIfEnded(); return; }
  state.phase = 'play';
  render();
  showBanner(`Round ${state.round} — your move`);
  turnSound();
  announce(`Round ${state.round}. Your move.`);
}

const handlers = {
  onCard(uid) {
    if (busy || state.phase !== 'play') return;
    state.selected = state.selected === uid ? null : uid;
    render();
  },
  onCardIndex(index) {
    const card = state.player.hand[index];
    if (card) handlers.onCard(card.uid);
  },
  onLane(laneIndex) {
    if (busy || state.phase !== 'play' || !state.selected) return;
    const result = playCard(state, 'player', state.selected, laneIndex);
    if (result.error) {
      showBanner(result.error);
      announce(result.error);
      return;
    }
    state.selected = null;
    render();
    animateEvents(result.events);
    if (state.phase === 'win' || state.phase === 'loss') finishIfEnded();
  },
  onEndTurn() {
    if (busy || state.phase !== 'play') return;
    runAiThenCombat();
  },
  onConfirm() {
    if (state.phase === 'title') startDuel();
    else if (state.phase === 'win' || state.phase === 'loss') rematch();
  },
  onHelp() { helpOpen = !helpOpen; render(); },
  onMute() {
    setMuted(!isMuted());
    showBanner(isMuted() ? '🔇 Sound off' : '🔊 Sound on');
  },
  onRematch() { rematch(); },
  onEscape() {
    if (helpOpen) { helpOpen = false; render(); }
    else { state.selected = null; render(); }
  },
};

bindKeyboard(handlers);
render();
