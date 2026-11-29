// The staged scenes behind ?shot=title|select|fight|special|ko.
// Each one plays the real rules forward from a fresh match for a
// fixed number of steps, steered by a simple demo pilot that walks
// in, pokes, blocks and spends its meter — so every screenshot is a
// frame of a real game, and the same seed always gives the same frame.

import { STEP } from './config.js';
import { PHASE_FIGHT, PHASE_ROUND_END, resetMatch, stepWorld } from './world.js';

const SAMPLE = STEP;
const EMPTY = { left: false, right: false, jump: false, down: false, jumpTap: false, jab: false, kick: false, upper: false, special: false };

// A demo pilot: reads range only, never the opponent's keys.
function pilot(world, self, foe) {
  const ctl = { ...EMPTY };
  const dist = Math.abs(foe.x - self.x);
  const toward = foe.x > self.x ? 'right' : 'left';
  const away = foe.x > self.x ? 'left' : 'right';
  const roll = world.rng();
  if (self.state === 'hit' || self.state === 'blockstun' || self.state === 'ko') return ctl;
  if (self.meter >= 50 && roll < 0.3) { ctl.special = true; return ctl; }
  if (dist > 170) { ctl[toward] = true; if (roll < 0.06) ctl.jumpTap = true; return ctl; }
  if (roll < 0.12) { ctl[away] = true; return ctl; }
  if (dist < 100 && roll < 0.5) { ctl.jab = true; return ctl; }
  if (dist < 150 && roll < 0.75) { ctl.kick = true; return ctl; }
  if (dist < 190 && roll < 0.85) { ctl.down = true; ctl.jab = true; return ctl; }
  if (roll < 0.9) { ctl.upper = true; return ctl; }
  ctl[toward] = true;
  return ctl;
}

function run(world, seconds, stopWhen) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = stepWorld(world, pilot(world, world.p1, world.p2), pilot(world, world.p2, world.p1), SAMPLE);
    if (stopWhen && stopWhen(world, events, i)) break;
  }
}

// Set `world` to the named scene and return the screen to draw.
export function stageShot(name, world, seed = 1) {
  resetMatch(world, 'bayu', 'agni', seed);
  if (name === 'title') {
    return { screen: 'title' };
  }
  if (name === 'select') {
    return { screen: 'select' };
  }
  if (name === 'fight') {
    // Six seconds in, stopping on a landed hit so sparks show.
    run(world, 6, (w, events, i) => i > 300 && events.some((e) => e.type === 'hit'));
    return { screen: 'world' };
  }
  if (name === 'special') {
    // Play until a special projectile is flying, then a few frames more.
    run(world, 90, (w) => w.projectiles.length > 0);
    run(world, 0.25);
    return { screen: 'world' };
  }
  if (name === 'ko') {
    // Play until a round ends with a winner.
    run(world, 120, (w) => w.phase === PHASE_ROUND_END && w.winner);
    return { screen: 'world' };
  }
  return { screen: 'title' };
}

export function shotPhase(world) {
  return world.phase === PHASE_FIGHT || world.phase === PHASE_ROUND_END ? 'world' : 'title';
}
