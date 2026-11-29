// Senja Duel — the game loop and the screens around the fight:
// title, fighter select, the match itself, and the rematch prompt.
// The loop steps the world at a fixed 1/60 s and draws every frame,
// so play is the same on any machine. A ?shot= name stages one of
// the screenshot scenes instead, for the screenshots.

import { CONTROLS, FIGHTER_IDS, STEP, VIEW } from './config.js';
import { attachInput, createInput, endFrame, readControls } from './input.js';
import { drawSelect, drawTitle, drawWorld } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, PHASE_MATCH_END, resetMatch, stepWorld } from './world.js';
import { createAudio, ensureAudio, playSound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

const input = createInput();
attachInput(input, canvas);
const audio = createAudio();
const world = createWorld(seed);

// Screen: 'title' | 'select' | 'fight'. Two-player mode is chosen on
// the title screen; otherwise player 2 is the computer.
let screen = 'title';
let twoPlayer = false;
let sel1 = 'bayu';
let sel2 = 'agni';
let lastTime = performance.now();
let acc = 0;
let elapsed = 0;
let shotScreen = null;

if (shotName) {
  shotScreen = stageShot(shotName, world, seed).screen;
  screen = 'fight';
  // Stage the world once more through the intro so the frame reads.
  window.__shotReady = true;
} else {
  resetMatch(world, 'bayu', 'agni', (Date.now() % 100000) + 1);
}

function onEvents(events) {
  for (const e of events) {
    if (e.type === 'hit') playSound(audio, e.heavy ? 'heavy' : 'hit');
    else if (e.type === 'block') playSound(audio, 'block');
    else if (e.type === 'special') playSound(audio, 'special');
    else if (e.type === 'fight') playSound(audio, 'bell');
    else if (e.type === 'roundEnd') playSound(audio, 'ko');
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  if (shotName) {
    // A staged screenshot: draw the staged frame, then stop the loop
    // from advancing the world — the frame must stay exactly as staged.
    if (shotScreen === 'title') drawTitle(ctx, elapsed, world, false);
    else if (shotScreen === 'select') drawSelect(ctx, elapsed, world, sel1, sel2);
    else drawWorld(ctx, world, elapsed);
    return;
  }

  const taps = new Set(input.pressed);
  if (taps.has('KeyM')) audio.muted = !audio.muted;
  if (taps.has('Escape')) {
    if (screen === 'fight') screen = 'title';
    else if (screen === 'select') screen = 'title';
  }

  if (screen === 'title') {
    drawTitle(ctx, elapsed, world, twoPlayer);
    if (taps.has('Enter') || taps.has('NumpadEnter')) {
      ensureAudio(audio);
      playSound(audio, 'select');
      screen = 'select';
    } else if (taps.has('KeyC')) {
      twoPlayer = !twoPlayer;
      playSound(audio, 'select');
    }
  } else if (screen === 'select') {
    const p1Left = taps.has('KeyA');
    const p1Right = taps.has('KeyD');
    const p2Left = taps.has('ArrowLeft');
    const p2Right = taps.has('ArrowRight');
    if (p1Left || p1Right) {
      const i = FIGHTER_IDS.indexOf(sel1);
      sel1 = FIGHTER_IDS[(i + (p1Right ? 1 : FIGHTER_IDS.length - 1)) % FIGHTER_IDS.length];
      playSound(audio, 'select');
    }
    if (p2Left || p2Right) {
      const i = FIGHTER_IDS.indexOf(sel2);
      sel2 = FIGHTER_IDS[(i + (p2Right ? 1 : FIGHTER_IDS.length - 1)) % FIGHTER_IDS.length];
      playSound(audio, 'select');
    }
    // Click a card to pick it.
    if (input.mouse.clicked) {
      const { x, y } = input.mouse;
      if (y > 200 && y < 500) {
        if (x > 190 && x < 490) { sel1 = 'bayu'; playSound(audio, 'select'); }
        else if (x > 790 && x < 1090) { sel1 = 'agni'; playSound(audio, 'select'); }
      }
    }
    drawSelect(ctx, elapsed, world, sel1, sel2);
    if (taps.has('Enter') || taps.has('NumpadEnter')) {
      ensureAudio(audio);
      playSound(audio, 'start');
      resetMatch(world, sel1, sel2, (Date.now() % 100000) + 1);
      world.ai.enabled = !twoPlayer;
      screen = 'fight';
    }
  } else {
    // The fight: fixed steps, then draw. Controls are read once per
    // frame so one tap is one attack, never two.
    const c1 = readControls(input, CONTROLS.p1);
    const c2 = readControls(input, CONTROLS.p2);
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 5) {
      const events = stepWorld(world, c1, c2, STEP);
      onEvents(events);
      acc -= STEP;
      guard += 1;
    }
    if (guard === 5) acc = 0;
    endFrame(input);
    drawWorld(ctx, world, elapsed);
    if (world.phase === PHASE_MATCH_END && (taps.has('Enter') || taps.has('NumpadEnter'))) {
      resetMatch(world, sel1, sel2, (Date.now() % 100000) + 1);
      world.ai.enabled = !twoPlayer;
      playSound(audio, 'start');
    }
  }
  if (screen !== 'fight') endFrame(input);
}

requestAnimationFrame(frame);
