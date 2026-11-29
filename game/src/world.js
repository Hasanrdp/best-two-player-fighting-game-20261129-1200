// The match itself: two fighters, the round clock, projectiles,
// sparks and dust, and the computer opponent. The world steps at a
// fixed 1/60 s, so a match is a pure function of its seed and its
// inputs — the same inputs always give the same fight.

import { FIGHTERS, MAX_HP, ROUND_SECONDS, ROUNDS_TO_WIN, STEP, VIEW } from './config.js';
import { applyHit, attackBox, createFighter, hurtHeight, resetFighter, updateFighter, BODY_H, BODY_W } from './fighter.js';
import { makeRng, range } from './random.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

export function createWorld(seed = 1) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    phase: PHASE_INTRO,
    phaseT: 0,
    round: 1,
    timer: ROUND_SECONDS,
    timeUp: false,
    winner: null,
    matchWinner: null,
    hitstop: 0,
    shake: 0,
    slowmo: 1,
    p1: createFighter(FIGHTERS.bayu, 420, 1),
    p2: createFighter(FIGHTERS.agni, 860, -1),
    projectiles: [],
    particles: [],
    floats: [],
    events: [],
    ai: { enabled: false, thinkT: 0, plan: 'idle', planT: 0 },
  };
  return world;
}

export function resetMatch(world, p1Id, p2Id, seed = 1) {
  world.rng = makeRng(seed);
  world.seed = seed;
  world.round = 1;
  world.timer = ROUND_SECONDS;
  world.timeUp = false;
  world.winner = null;
  world.matchWinner = null;
  world.hitstop = 0;
  world.shake = 0;
  world.slowmo = 1;
  world.projectiles = [];
  world.particles = [];
  world.floats = [];
  world.events = [];
  world.p1 = createFighter(FIGHTERS[p1Id], 420, 1);
  world.p2 = createFighter(FIGHTERS[p2Id], 860, -1);
  startRound(world);
}

export function startRound(world) {
  world.phase = PHASE_INTRO;
  world.phaseT = 0;
  world.timer = ROUND_SECONDS;
  world.timeUp = false;
  world.winner = null;
  world.projectiles = [];
  resetFighter(world.p1, 420, 1);
  resetFighter(world.p2, 860, -1);
}

function spawnSparks(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const v = range(world.rng, speed * 0.4, speed);
    world.particles.push({
      kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120,
      life: range(world.rng, 0.15, 0.35), maxLife: 0.35, color, size: range(world.rng, 3, 7),
    });
  }
}

function spawnDust(world, x, y, n) {
  for (let i = 0; i < n; i += 1) {
    world.particles.push({
      kind: 'dust', x: x + range(world.rng, -24, 24), y: y - range(world.rng, 0, 8),
      vx: range(world.rng, -60, 60), vy: range(world.rng, -90, -10),
      life: range(world.rng, 0.25, 0.5), maxLife: 0.5, color: '#d8c9a3', size: range(world.rng, 4, 9),
    });
  }
}

function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color, life: 0.7, maxLife: 0.7 });
}

function fireSpecial(world, f) {
  const sp = f.def.special;
  const x = f.x + f.facing * (BODY_W / 2 + sp.size / 2 + 6);
  const y = f.y - 110;
  world.projectiles.push({
    x, y, vx: f.facing * sp.speed, size: sp.size, owner: f,
    move: { ...sp, hitstun: 0.45, blockstun: 0.25, knock: 260 },
    color: f.def.color, life: 2.2, hit: false,
  });
  world.events.push({ type: 'special', fighter: f.def.id });
  spawnSparks(world, x, y, f.def.color, 8, 220);
}

// --- the computer opponent -------------------------------------------------
// A readable plan, re-picked every half second: walk in, poke, block,
// jump in, or spend the meter. It reads range, not the player's keys,
// so it can be beaten by baiting it — that is the match-up to learn.
function aiControls(world, self, foe) {
  const ai = world.ai;
  const dist = Math.abs(foe.x - self.x);
  const ctl = { left: false, right: false, jump: false, down: false, jumpTap: false, jab: false, kick: false, upper: false, special: false };
  ai.thinkT -= STEP;
  if (ai.thinkT <= 0) {
    ai.thinkT = 0.4 + world.rng() * 0.3;
    const roll = world.rng();
    if (self.meter >= 50 && dist > 120 && roll < 0.5) ai.plan = 'special';
    else if (dist < 90 && roll < 0.45) ai.plan = 'jab';
    else if (dist < 150 && roll < 0.65) ai.plan = 'kick';
    else if (dist < 170 && roll < 0.75) ai.plan = 'sweep';
    else if (roll < 0.82) ai.plan = 'approach';
    else if (roll < 0.9) ai.plan = 'block';
    else ai.plan = 'jumpin';
    ai.planT = 0.35 + world.rng() * 0.4;
  }
  ai.planT -= STEP;
  const toward = foe.x > self.x ? 'right' : 'left';
  const away = foe.x > self.x ? 'left' : 'right';
  switch (ai.plan) {
    case 'approach': ctl[toward] = true; break;
    case 'block': ctl[away] = true; break;
    case 'jumpin':
      ctl[toward] = true;
      if (self.onGround && world.rng() < 0.12) ctl.jumpTap = true;
      if (!self.onGround && dist < 140) ctl.kick = true;
      break;
    case 'jab': if (dist < 110) ctl.jab = true; else ctl[toward] = true; break;
    case 'kick': if (dist < 170) ctl.kick = true; else ctl[toward] = true; break;
    case 'sweep': if (dist < 190) ctl.jab = true; else ctl[toward] = true; break;
    case 'special': if (self.meter >= 50) ctl.special = true; else ctl[toward] = true; break;
    default: break;
  }
  // Crouch-sweep: the AI's "jab" while crouching is a sweep.
  if (ai.plan === 'sweep' && dist < 190) { ctl.down = true; ctl.jab = true; }
  return ctl;
}

// --- one fixed step ---------------------------------------------------------

export function stepWorld(world, ctl1, ctl2, dt = STEP) {
  world.events = [];
  if (world.hitstop > 0) {
    world.hitstop -= dt;
    return world.events;
  }
  const scaled = dt * world.slowmo;
  world.phaseT += scaled;

  if (world.phase === PHASE_INTRO) {
    updateFighter(world.p1, { left: false, right: false, jump: false, down: false, jumpTap: false, jab: false, kick: false, upper: false, special: false }, world.p2, scaled);
    updateFighter(world.p2, { left: false, right: false, jump: false, down: false, jumpTap: false, jab: false, kick: false, upper: false, special: false }, world.p1, scaled);
    if (world.phaseT > 1.6) {
      world.phase = PHASE_FIGHT;
      world.phaseT = 0;
      world.events.push({ type: 'fight' });
    }
    return world.events;
  }

  if (world.phase === PHASE_ROUND_END) {
    updateFighter(world.p1, { left: false, right: false, jump: false, down: false, jumpTap: false, jab: false, kick: false, upper: false, special: false }, world.p2, scaled);
    updateFighter(world.p2, { left: false, right: false, jump: false, down: false, jumpTap: false, jab: false, kick: false, upper: false, special: false }, world.p1, scaled);
    stepParticles(world, scaled);
    if (world.phaseT > 0.7) world.slowmo = 1;
    if (world.phaseT > 2.4) {
      if (world.matchWinner) {
        world.phase = PHASE_MATCH_END;
        world.phaseT = 0;
      } else {
        world.round += 1;
        startRound(world);
      }
    }
    return world.events;
  }

  if (world.phase === PHASE_MATCH_END) {
    stepParticles(world, scaled);
    return world.events;
  }

  // PHASE_FIGHT
  world.timer -= scaled;
  if (world.timer <= 0) {
    world.timer = 0;
    endRoundByTime(world);
    return world.events;
  }

  const c1 = ctl1;
  const c2 = world.ai.enabled ? aiControls(world, world.p2, world.p1) : ctl2;
  const wasFiring1 = world.p1.justFired;
  const wasFiring2 = world.p2.justFired;
  updateFighter(world.p1, c1, world.p2, scaled);
  updateFighter(world.p2, c2, world.p1, scaled);
  if (world.p1.justFired && !wasFiring1) fireSpecial(world, world.p1);
  if (world.p2.justFired && !wasFiring2) fireSpecial(world, world.p2);

  // Push bodies apart so fighters never stand inside each other.
  const minGap = BODY_W * 0.9;
  const gap = world.p2.x - world.p1.x;
  if (Math.abs(gap) < minGap && world.p1.onGround && world.p2.onGround) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    world.p1.x -= dir * push;
    world.p2.x += dir * push;
  }

  resolveAttacks(world);
  stepProjectiles(world, scaled);
  stepParticles(world, scaled);

  // A KO ends the round.
  const loser = world.p1.hp <= 0 ? world.p1 : world.p2.hp <= 0 ? world.p2 : null;
  if (loser) {
    const winner = loser === world.p1 ? world.p2 : world.p1;
    endRound(world, winner, 'KO');
  }
  return world.events;
}

function resolveAttacks(world) {
  for (const [attacker, defender] of [[world.p1, world.p2], [world.p2, world.p1]]) {
    if (attacker.state !== 'attack' || attacker.hasHit) continue;
    const box = attackBox(attacker);
    if (!box) continue;
    const top = defender.y - hurtHeight(defender);
    const overlap = box.x1 > defender.x - BODY_W / 2 && box.x0 < defender.x + BODY_W / 2
      && box.y1 > top && box.y0 < defender.y;
    if (!overlap) continue;
    attacker.hasHit = true;
    const move = attacker.def.moves[attacker.move];
    const result = applyHit(defender, move, attacker);
    const cx = (Math.max(box.x0, defender.x - BODY_W / 2) + Math.min(box.x1, defender.x + BODY_W / 2)) / 2;
    const cy = (box.y0 + box.y1) / 2;
    if (result === 'hit') {
      world.hitstop = move.damage >= 10 ? 0.09 : 0.045;
      world.shake = move.damage >= 10 ? 9 : 5;
      spawnSparks(world, cx, cy, '#ffd166', move.damage >= 10 ? 16 : 10, 420);
      addFloat(world, cx, cy - 30, `-${Math.round(move.damage * attacker.def.damage)}`, '#ffffff');
      world.events.push({ type: 'hit', heavy: move.damage >= 10 });
    } else {
      world.hitstop = 0.03;
      spawnSparks(world, cx, cy, '#93c5fd', 6, 260);
      addFloat(world, cx, cy - 30, 'BLOCK', '#93c5fd');
      world.events.push({ type: 'block' });
    }
  }
}

function stepProjectiles(world, dt) {
  for (const p of world.projectiles) {
    p.x += p.vx * dt;
    p.life -= dt;
    p.hit = p.hit || p.life <= 0 || p.x < 20 || p.x > VIEW.width - 20;
    const foe = p.owner === world.p1 ? world.p2 : world.p1;
    if (!p.hit) {
      const top = foe.y - hurtHeight(foe);
      const hitBox = Math.abs(p.x - foe.x) < BODY_W / 2 + p.size / 2 && p.y > top && p.y < foe.y;
      if (hitBox) {
        p.hit = true;
        const result = applyHit(foe, p.move, p.owner);
        if (result === 'hit') {
          world.hitstop = 0.09;
          world.shake = 9;
          spawnSparks(world, p.x, p.y, p.color, 18, 460);
          addFloat(world, p.x, p.y - 40, `-${Math.round(p.move.damage * p.owner.def.damage)}`, '#ffffff');
          world.events.push({ type: 'hit', heavy: true });
        } else {
          spawnSparks(world, p.x, p.y, '#93c5fd', 8, 300);
          world.events.push({ type: 'block' });
        }
      }
    }
  }
  world.projectiles = world.projectiles.filter((p) => !p.hit);
}

function stepParticles(world, dt) {
  for (const pt of world.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 900 * dt;
    pt.life -= dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  for (const fl of world.floats) {
    fl.y -= 46 * dt;
    fl.life -= dt;
  }
  world.floats = world.floats.filter((fl) => fl.life > 0);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 40 * dt);
}

function endRoundByTime(world) {
  world.timeUp = true;
  if (world.p1.hp === world.p2.hp) {
    // A draw round: nobody takes it, replay the round.
    world.winner = null;
    world.events.push({ type: 'draw' });
    world.phase = PHASE_ROUND_END;
    world.phaseT = 0;
    world.slowmo = 1;
    return;
  }
  const winner = world.p1.hp > world.p2.hp ? world.p1 : world.p2;
  endRound(world, winner, 'TIME');
}

function endRound(world, winner, how) {
  world.winner = winner;
  winner.wins += 1;
  winner.state = 'win';
  winner.stateT = 0;
  winner.vx = 0;
  const loser = winner === world.p1 ? world.p2 : world.p1;
  if (loser.state !== 'ko') { loser.state = 'ko'; loser.stateT = 0; }
  world.phase = PHASE_ROUND_END;
  world.phaseT = 0;
  world.slowmo = 0.35;
  world.events.push({ type: 'roundEnd', winner: winner.def.id, how });
  if (winner.wins >= ROUNDS_TO_WIN) {
    world.matchWinner = winner;
  }
}

export function hpFraction(f) {
  return Math.max(0, f.hp) / MAX_HP;
}
