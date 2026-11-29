// Cinder Clash — boot and the frame loop.
// Sizes the 1280x720 canvas into the window, runs the game at a fixed
// 60 Hz step, and stages the deterministic screenshot scenes behind
// ?shot=<scene> (&mute=1 silences the synth audio for captures).

import { Game, SCREEN } from './game.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const muted = params.get('mute') === '1';

const sound = new SoundEngine();
const input = new Input();
input.attach();
input.onFirstGesture = () => sound.unlock();

const game = new Game(canvas, sound, input);
if (muted) sound.muted = true;

function resize() {
  const scale = Math.min(window.innerWidth / SCREEN.W, window.innerHeight / SCREEN.H);
  canvas.width = SCREEN.W;
  canvas.height = SCREEN.H;
  canvas.style.width = `${Math.floor(SCREEN.W * scale)}px`;
  canvas.style.height = `${Math.floor(SCREEN.H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

if (shot) {
  game.applyShot(shot);
  window.__shotReady = true;
}

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard < 4) {
    game.update(STEP);
    acc -= STEP;
    guard += 1;
  }
  game.draw();
  const label = game.screen === 'fight' && game.match
    ? `Round ${game.match.round}, ${Math.ceil(game.match.timer)} seconds left`
    : game.screen;
  if (statusEl.textContent !== label) statusEl.textContent = label;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for debugging and for the screenshot harness.
window.__cinderClash = game;
