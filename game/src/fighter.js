// One fighter: position, health, meter and the state machine that
// turns button taps into moves. A fighter is always in exactly one
// state — idle, walk, jump, crouch, block, attack, hit, blockstun,
// ko or win — and each state decides what the next input may do.
// Nothing here draws; render.js reads these fields.

import { FLOOR_Y, GRAVITY, JUMP_SPEED, MAX_HP, MAX_METER, SPECIAL_COST, STAGE, STEP, WALK_SPEED } from './config.js';

export const BODY_W = 64;
export const BODY_H = 168;
export const CROUCH_H = 108;

export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: MAX_HP,
    meter: 0,
    wins: 0,
    state: 'intro',
    stateT: 0,
    move: null,
    moveT: 0,
    hasHit: false,
    justFired: false,
    stunT: 0,
    onGround: true,
    blocking: false,
    crouching: false,
    flash: 0,
  };
}

export function resetFighter(f, x, facing) {
  f.x = x;
  f.y = FLOOR_Y;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.hp = MAX_HP;
  f.meter = 0;
  f.state = 'intro';
  f.stateT = 0;
  f.move = null;
  f.moveT = 0;
  f.hasHit = false;
  f.justFired = false;
  f.stunT = 0;
  f.onGround = true;
  f.blocking = false;
  f.crouching = false;
  f.flash = 0;
}

function startAttack(f, key) {
  const move = f.def.moves[key];
  f.state = 'attack';
  f.stateT = 0;
  f.move = key;
  f.moveT = 0;
  f.hasHit = false;
  f.vx = 0;
  if (key === 'sweep' || key === 'upper') f.crouching = key === 'sweep';
}

function startSpecial(f) {
  f.state = 'special';
  f.stateT = 0;
  f.move = null;
  f.moveT = 0;
  f.hasHit = false;
  f.justFired = false;
  f.meter -= SPECIAL_COST;
  f.vx = 0;
}

export function hurtHeight(f) {
  return f.crouching || f.state === 'crouch' || f.state === 'block' ? CROUCH_H : BODY_H;
}

// The attack's hitbox while its active frames run, else null.
// Reach is measured from the fighter's front edge.
export function attackBox(f) {
  if (f.state !== 'attack' || !f.move) return null;
  const move = f.def.moves[f.move];
  if (f.moveT < move.startup || f.moveT > move.startup + move.active) return null;
  const front = f.x + f.facing * (BODY_W / 2);
  const x0 = Math.min(front, front + f.facing * move.reach);
  const x1 = Math.max(front, front + f.facing * move.reach);
  const top = f.y - (f.move === 'sweep' ? 60 : f.move === 'upper' ? 190 : 150);
  return { x0, x1, y0: top, y1: f.y };
}

// Is the fighter holding away from the opponent right now?
function holdingAway(ctl, f, foe) {
  const away = foe.x > f.x ? 'left' : 'right';
  return ctl[away];
}

export function updateFighter(f, ctl, foe, dt) {
  f.stateT += dt;
  if (f.move || f.state === 'special') f.moveT += dt;
  if (f.flash > 0) f.flash -= dt;

  // Face the opponent whenever free to turn.
  if (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block') {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  switch (f.state) {
    case 'intro': {
      if (f.stateT > 0.9) { f.state = 'idle'; f.stateT = 0; }
      break;
    }
    case 'idle':
    case 'walk': {
      f.crouching = false;
      f.blocking = false;
      const toward = foe.x > f.x ? 'right' : 'left';
      if (ctl.down) {
        f.state = 'crouch';
        f.stateT = 0;
        f.vx = 0;
      } else if (holdingAway(ctl, f, foe)) {
        f.state = 'block';
        f.stateT = 0;
        f.vx = 0;
        f.blocking = true;
      } else if (ctl[toward] || ctl.left || ctl.right) {
        f.state = 'walk';
        f.stateT = f.state === 'walk' ? f.stateT : 0;
        const dir = ctl.left ? -1 : ctl.right ? 1 : 0;
        f.vx = dir * WALK_SPEED * f.def.speed;
      } else {
        f.state = 'idle';
        f.vx = 0;
      }
      if (ctl.jumpTap && f.onGround) {
        f.vy = -JUMP_SPEED * f.def.jump;
        f.onGround = false;
        f.state = 'jump';
        f.stateT = 0;
      } else if (ctl.jab) startAttack(f, f.state === 'crouch' ? 'sweep' : 'jab');
      else if (ctl.kick) startAttack(f, 'kick');
      else if (ctl.upper) startAttack(f, 'upper');
      else if (ctl.special && f.meter >= SPECIAL_COST) startSpecial(f);
      break;
    }
    case 'crouch': {
      f.crouching = true;
      f.vx = 0;
      if (!ctl.down) { f.state = 'idle'; f.stateT = 0; f.crouching = false; }
      else if (holdingAway(ctl, f, foe)) { f.state = 'block'; f.stateT = 0; f.blocking = true; }
      else if (ctl.jab) startAttack(f, 'sweep');
      else if (ctl.special && f.meter >= SPECIAL_COST) startSpecial(f);
      break;
    }
    case 'block': {
      f.blocking = true;
      f.crouching = ctl.down;
      f.vx = 0;
      if (!holdingAway(ctl, f, foe)) {
        f.blocking = false;
        f.state = ctl.down ? 'crouch' : 'idle';
        f.stateT = 0;
      } else if (ctl.jumpTap && f.onGround) {
        f.blocking = false;
        f.vy = -JUMP_SPEED * f.def.jump;
        f.onGround = false;
        f.state = 'jump';
        f.stateT = 0;
      }
      break;
    }
    case 'jump': {
      const dir = ctl.left ? -1 : ctl.right ? 1 : 0;
      f.vx = dir * WALK_SPEED * 0.85 * f.def.speed;
      if (ctl.kick || ctl.jab) {
        f.state = 'attack';
        f.stateT = 0;
        f.move = 'airkick';
        f.moveT = 0;
        f.hasHit = false;
      }
      break;
    }
    case 'attack': {
      const move = f.def.moves[f.move];
      const total = move.startup + move.active + move.recovery;
      if (f.onGround) f.vx = 0;
      if (f.moveT >= total) {
        f.state = f.onGround ? 'idle' : 'jump';
        f.stateT = 0;
        f.move = null;
        f.crouching = false;
      }
      break;
    }
    case 'special': {
      const sp = f.def.special;
      const total = sp.startup + sp.active + sp.recovery;
      if (!f.justFired && f.moveT >= sp.startup) {
        f.justFired = true;
      }
      if (f.moveT >= total) {
        f.state = 'idle';
        f.stateT = 0;
      }
      break;
    }
    case 'hit':
    case 'blockstun': {
      f.vx *= 0.86;
      const stun = f.stunT ?? 0.25;
      if (f.stateT >= stun) {
        f.state = 'idle';
        f.stateT = 0;
        f.move = null;
        f.stunT = 0;
      }
      break;
    }
    case 'ko':
    case 'win':
      f.vx = 0;
      break;
    default:
      break;
  }

  // Gravity and the floor.
  if (!f.onGround) {
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y >= FLOOR_Y) {
      f.y = FLOOR_Y;
      f.vy = 0;
      f.onGround = true;
      if (f.state === 'jump' || (f.state === 'attack' && f.move === 'airkick')) {
        f.state = 'idle';
        f.stateT = 0;
        f.move = null;
      }
    }
  }
  f.x += f.vx * dt;
  f.x = Math.max(STAGE.left + BODY_W / 2, Math.min(STAGE.right - BODY_W / 2, f.x));
}

// Apply a landed hit. `move` is any move-like object with damage,
// hitstun, blockstun, knock and optional launch. Returns 'hit' or 'blocked'.
export function applyHit(defender, move, attacker) {
  const blocked = defender.blocking && defender.onGround && defender.state !== 'hit' && defender.state !== 'ko';
  const damage = Math.round(move.damage * attacker.def.damage);
  if (blocked) {
    defender.hp = Math.max(1, defender.hp - 1);
    defender.state = 'blockstun';
    defender.stateT = 0;
    defender.stunT = move.blockstun;
    defender.vx = attacker.facing * 90;
    defender.meter = Math.min(MAX_METER, defender.meter + 4);
    attacker.meter = Math.min(MAX_METER, attacker.meter + 2);
    return 'blocked';
  }
  defender.hp = Math.max(0, defender.hp - damage);
  defender.state = 'hit';
  defender.stateT = 0;
  defender.stunT = move.hitstun;
  defender.flash = 0.12;
  defender.vx = attacker.facing * move.knock;
  if (move.launch) {
    defender.vy = -move.launch;
    defender.onGround = false;
  }
  defender.meter = Math.min(MAX_METER, defender.meter + 4);
  attacker.meter = Math.min(MAX_METER, attacker.meter + 6);
  if (defender.hp <= 0) {
    defender.state = 'ko';
    defender.stateT = 0;
    defender.vx = attacker.facing * 160;
  }
  return 'hit';
}
