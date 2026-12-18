// input.js — keyboard play: number keys pick a card from your hand,
// Q/W/E play it into a lane, Space ends the turn. Mouse play lives in
// render.js (click card, click lane); both paths call the same handlers.

export function bindKeyboard(handlers) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '8') handlers.onCardIndex(Number(key) - 1);
    else if (key === 'q') handlers.onLane(0);
    else if (key === 'w') handlers.onLane(1);
    else if (key === 'e') handlers.onLane(2);
    else if (key === ' ') { event.preventDefault(); handlers.onEndTurn(); }
    else if (key === 'enter') handlers.onConfirm();
    else if (key === 'h') handlers.onHelp();
    else if (key === 'm') handlers.onMute();
    else if (key === 'r') handlers.onRematch();
    else if (key === 'escape') handlers.onEscape();
  });
}
