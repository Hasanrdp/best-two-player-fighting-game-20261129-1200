// Everything the eye sees, drawn on one canvas with plain 2D shapes:
// a Jakarta rooftop at sunset, two fighters drawn as distinct
// silhouettes in their own colours, and a HUD that reads at a glance.
// No images, no fonts from the network — the stage, the fighters and
// the sparks are all code, so the game loads nothing but its own files.

import { FLOOR_Y, MAX_HP, MAX_METER, ROUND_SECONDS, VIEW } from './config.js';
import { BODY_W, BODY_H, hurtHeight } from './fighter.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

function limb(ctx, x0, y0, x1, y1, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// --- the stage ---------------------------------------------------------------

function drawSky(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, '#2b1055');
  sky.addColorStop(0.45, '#7597de');
  sky.addColorStop(0.62, '#f77f4a');
  sky.addColorStop(0.78, '#ffb347');
  sky.addColorStop(1, '#ffd98a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, FLOOR_Y + 4);
  // Low sun, half sunk behind the skyline.
  const sunY = 470 + Math.sin(t * 0.1) * 2;
  const sun = ctx.createRadialGradient(640, sunY, 10, 640, sunY, 150);
  sun.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  sun.addColorStop(0.5, 'rgba(255, 170, 90, 0.55)');
  sun.addColorStop(1, 'rgba(255, 170, 90, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(440, sunY - 160, 400, 320);
  circle(ctx, 640, sunY, 62, '#ffdf8a');
  circle(ctx, 640, sunY, 46, '#ffe9ad');
  // Slow clouds.
  ctx.fillStyle = 'rgba(255, 220, 180, 0.35)';
  for (let i = 0; i < 5; i += 1) {
    const cx = ((i * 340 + t * 12) % 1500) - 110;
    const cy = 90 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 90, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 60, cy + 8, 70, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Far skyline, then near skyline with lit windows.
  drawSkyline(ctx, 0.35, '#5b3a8c', 300, 0);
  drawSkyline(ctx, 0.6, '#3c2060', 380, 7);
  drawSkyline(ctx, 1, '#241238', 470, 13);
}

function drawSkyline(ctx, haze, color, base, seedOff) {
  ctx.fillStyle = color;
  let x = -20;
  let i = 0;
  while (x < VIEW.width + 40) {
    const w = 50 + ((i * 37 + seedOff * 13) % 70);
    const h = 60 + ((i * 53 + seedOff * 29) % 150) * haze;
    ctx.fillRect(x, base - h, w, h + 4);
    if (haze > 0.5) {
      ctx.fillStyle = 'rgba(255, 200, 110, 0.75)';
      for (let wy = base - h + 14; wy < base - 12; wy += 26) {
        for (let wx = x + 10; wx < x + w - 10; wx += 22) {
          if ((wx * 7 + wy * 13) % 5 < 2) ctx.fillRect(wx, wy, 7, 9);
        }
      }
      ctx.fillStyle = color;
    }
    x += w + 14;
    i += 1;
  }
}

function drawRoof(ctx, t) {
  // Rooftop floor: warm tiles with a front edge and a railing shadow.
  ctx.fillStyle = '#7a4a2b';
  ctx.fillRect(0, FLOOR_Y, VIEW.width, VIEW.height - FLOOR_Y);
  ctx.fillStyle = '#8d5a35';
  for (let x = 0; x < VIEW.width; x += 86) {
    ctx.fillRect(x, FLOOR_Y + 8, 2, VIEW.height - FLOOR_Y - 8);
  }
  ctx.fillStyle = '#5d3a20';
  ctx.fillRect(0, FLOOR_Y, VIEW.width, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, FLOOR_Y + 6, VIEW.width, 10);
  // Lanterns on poles at both ends, swaying gently.
  for (const lx of [70, 1210]) {
    const sway = Math.sin(t * 0.9 + lx) * 4;
    ctx.strokeStyle = '#3a2415';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(lx, FLOOR_Y);
    ctx.lineTo(lx + sway * 0.4, FLOOR_Y - 150);
    ctx.stroke();
    const glow = ctx.createRadialGradient(lx + sway, FLOOR_Y - 132, 4, lx + sway, FLOOR_Y - 132, 46);
    glow.addColorStop(0, 'rgba(255, 190, 90, 0.85)');
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx + sway - 46, FLOOR_Y - 178, 92, 92);
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.ellipse(lx + sway, FLOOR_Y - 132, 16, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(lx + sway - 16, FLOOR_Y - 138, 32, 4);
    ctx.fillRect(lx + sway - 16, FLOOR_Y - 128, 32, 4);
  }
}

// --- the fighters ------------------------------------------------------------

// Pose numbers per state, in the fighter's local space (feet at 0,0,
// facing +x). Returns hip height, lean, and limb endpoints.
function poseFor(f, t) {
  const bob = Math.sin(t * 3 + f.x * 0.01) * 3;
  const base = { hip: -96 + bob * 0.4, lean: 0, headTilt: 0, frontArm: [26, -108, 46, -96], backArm: [22, -106, 8, -88], frontLeg: [-4, 0, -16, 0], backLeg: [6, 0, 20, 0], crouch: 0 };
  switch (f.state) {
    case 'walk': {
      const ph = t * 10;
      base.frontLeg = [-4, 0, -16 + Math.sin(ph) * 16, 0];
      base.backLeg = [6, 0, 18 - Math.sin(ph) * 16, 0];
      base.hip = -94;
      break;
    }
    case 'crouch':
    case 'block': {
      base.hip = -62;
      base.crouch = 1;
      base.frontLeg = [-6, 0, -26, 0];
      base.backLeg = [8, 0, 26, 0];
      base.frontArm = [24, -72, 44, -66];
      base.backArm = [20, -70, 42, -84];
      if (f.state === 'block') { base.lean = -0.12; base.frontArm = [24, -74, 48, -78]; base.backArm = [20, -72, 46, -60]; }
      break;
    }
    case 'jump': {
      base.frontLeg = [-4, 0, -22, -18];
      base.backLeg = [6, 0, 22, -8];
      base.frontArm = [26, -108, 52, -128];
      base.backArm = [22, -106, 2, -128];
      break;
    }
    case 'attack': {
      const m = f.def.moves[f.move];
      const k = m ? Math.min(1, f.moveT / Math.max(0.01, m.startup)) : 1;
      if (f.move === 'jab') {
        base.frontArm = [26, -108, 26 + 62 * k, -108];
        base.backArm = [22, -106, 10, -88];
        base.lean = 0.14 * k;
      } else if (f.move === 'kick') {
        base.frontLeg = [-4, 0, 8 + 84 * k, -52];
        base.backLeg = [6, 0, 22, 0];
        base.lean = -0.1 * k;
        base.frontArm = [26, -108, 44, -88];
      } else if (f.move === 'sweep') {
        base.hip = -58;
        base.crouch = 1;
        base.frontLeg = [-6, 0, -10 + 92 * k, 0];
        base.backLeg = [8, 0, 30, 0];
        base.lean = 0.2 * k;
      } else if (f.move === 'upper') {
        base.frontArm = [26, -108, 44, -108 - 62 * k];
        base.backArm = [22, -106, 6, -90];
        base.lean = -0.16 * k;
        base.hip = -100;
      } else if (f.move === 'airkick') {
        base.frontLeg = [-4, 0, 10 + 70 * k, -40];
        base.backLeg = [6, 0, 24, -6];
        base.lean = 0.18;
      }
      break;
    }
    case 'special': {
      const sp = f.def.special;
      const k = Math.min(1, f.moveT / Math.max(0.01, sp.startup));
      base.frontArm = [26, -108, 30 + 40 * k, -108 - 10 * k];
      base.backArm = [22, -106, 4, -92];
      base.lean = 0.2 * k;
      break;
    }
    case 'hit': {
      base.lean = -0.28;
      base.headTilt = -0.3;
      base.frontArm = [26, -108, 40, -128];
      base.backArm = [22, -106, 2, -122];
      break;
    }
    case 'blockstun': {
      base.lean = -0.14;
      base.frontArm = [24, -74, 48, -78];
      base.backArm = [20, -72, 46, -60];
      break;
    }
    case 'ko': {
      base.hip = -26;
      base.lean = -1.35;
      base.frontLeg = [-4, 0, -30, 0];
      base.backLeg = [6, 0, 28, 0];
      base.frontArm = [26, -108, 30, -60];
      break;
    }
    case 'win': {
      base.frontArm = [26, -108, 44, -168];
      base.backArm = [22, -106, 6, -128];
      base.lean = -0.06;
      break;
    }
    default: break;
  }
  return base;
}

function drawFighter(ctx, f, t) {
  const def = f.def;
  const p = poseFor(f, t);
  const shadowW = 52 - Math.max(0, (FLOOR_Y - f.y)) * 0.12;
  ctx.save();
  ctx.translate(f.x, FLOOR_Y);
  ctx.fillStyle = 'rgba(20, 8, 30, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, Math.max(18, shadowW), 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, f.y - FLOOR_Y);
  ctx.scale(1.18, 1.18);
  ctx.scale(f.facing, 1);
  if (f.flash > 0) ctx.globalAlpha = 0.8;

  const dark = def.dark;
  const main = def.color;
  const skin = def.id === 'bayu' ? '#e8b98a' : '#c98d5f';
  const pants = def.id === 'bayu' ? '#134e4a' : '#431407';

  // Legs (behind torso).
  limb(ctx, p.backLeg[0], p.hip, p.backLeg[2], p.backLeg[3], 13, pants);
  limb(ctx, p.frontLeg[0], p.hip, p.frontLeg[2], p.frontLeg[3], 13, pants);
  // Back arm.
  limb(ctx, p.backArm[0], p.backArm[1], p.backArm[2], p.backArm[3], 11, dark);
  // Torso: a tapered gi top, belt, and chest mark.
  ctx.save();
  ctx.translate(0, p.hip);
  ctx.rotate(p.lean);
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(-20, -52);
  ctx.quadraticCurveTo(0, -62, 22, -50);
  ctx.lineTo(18, 6);
  ctx.lineTo(-18, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = def.id === 'bayu' ? '#f0fdfa' : '#ffedd5';
  ctx.fillRect(-19, -2, 38, 7);
  if (def.id === 'agni') {
    circle(ctx, 0, -34, 8, '#fbbf24');
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(-26, -46); ctx.lineTo(-40, -58); ctx.lineTo(-22, -58);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(26, -46); ctx.lineTo(40, -58); ctx.lineTo(22, -58);
    ctx.closePath();
    ctx.fill();
  } else {
    // Bayu's scarf, fluttering behind.
    const wave = Math.sin(t * 6) * 6;
    ctx.strokeStyle = '#99f6e4';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, -48);
    ctx.quadraticCurveTo(-44, -52 + wave, -62, -40 + wave * 1.6);
    ctx.stroke();
  }
  // Head.
  circle(ctx, 4, -72, 15, skin);
  ctx.fillStyle = def.id === 'bayu' ? '#0f172a' : '#1c0a00';
  ctx.beginPath();
  ctx.arc(4, -76, 15, Math.PI, 0);
  ctx.fill();
  if (def.id === 'bayu') {
    // Headband with two tails.
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-11, -76); ctx.lineTo(19, -76);
    ctx.stroke();
    const w2 = Math.sin(t * 5) * 5;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-11, -74); ctx.quadraticCurveTo(-30, -66 + w2, -40, -52 + w2);
    ctx.stroke();
  } else {
    // Topknot.
    ctx.fillStyle = '#1c0a00';
    ctx.beginPath();
    ctx.arc(4, -92, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, -96, 8, 4);
  }
  // Eye.
  circle(ctx, 12, -72, 2.4, '#111827');
  ctx.restore();
  // Front arm (in front of torso).
  limb(ctx, p.frontArm[0], p.frontArm[1], p.frontArm[2], p.frontArm[3], 11, main);
  circle(ctx, p.frontArm[2], p.frontArm[3], 7, skin);
  circle(ctx, p.backArm[2], p.backArm[3], 6, skin);
  ctx.restore();
}

// --- projectiles, particles, floats ------------------------------------------

function drawProjectiles(ctx, world) {
  for (const p of world.projectiles) {
    const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.size * 1.6);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, p.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * 1.6, 0, Math.PI * 2);
    ctx.fill();
    circle(ctx, p.x, p.y, p.size * 0.55, '#ffffff');
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x - p.vx * 0.05, p.y, p.size * 0.9, p.size * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = a;
    if (pt.kind === 'spark') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - pt.vx * 0.03, pt.y - pt.vy * 0.03);
      ctx.stroke();
      circle(ctx, pt.x, pt.y, pt.size * 0.6, '#ffffff');
    } else {
      circle(ctx, pt.x, pt.y, pt.size * a, pt.color);
    }
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  for (const fl of world.floats) {
    ctx.globalAlpha = Math.max(0, fl.life / fl.maxLife);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
}

// --- HUD ----------------------------------------------------------------------

function bar(ctx, x, y, w, h, frac, color, bg, flip) {
  ctx.fillStyle = 'rgba(10, 6, 20, 0.85)';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  const fw = Math.max(0, w * frac);
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x, y, w, 3);
}

function drawHud(ctx, world) {
  const { p1, p2 } = world;
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(p1.def.name, 48, 52);
  ctx.textAlign = 'right';
  ctx.fillText(p2.def.name, 1232, 52);
  ctx.textAlign = 'center';
  bar(ctx, 48, 62, 480, 22, p1.hp / MAX_HP, p1.def.color, '#3f1d2e', false);
  bar(ctx, 752, 62, 480, 22, p2.hp / MAX_HP, p2.def.color, '#3f1d2e', true);
  // Meter bars.
  bar(ctx, 48, 92, 300, 10, p1.meter / MAX_METER, '#facc15', '#33230a', false);
  bar(ctx, 932, 92, 300, 10, p2.meter / MAX_METER, '#facc15', '#33230a', true);
  ctx.font = 'bold 12px sans-serif';
  ctx.fillStyle = '#fde68a';
  ctx.textAlign = 'left';
  ctx.fillText(p1.meter >= 50 ? 'SPECIAL READY — H' : 'METER', 48, 122);
  ctx.textAlign = 'right';
  ctx.fillText(p2.meter >= 50 ? 'SPECIAL READY — L' : 'METER', 1232, 122);
  // Round pips.
  for (let i = 0; i < 2; i += 1) {
    circle(ctx, 240 + i * 26, 132, 8, i < p1.wins ? '#ffd166' : 'rgba(255,255,255,0.25)');
    circle(ctx, 1040 - i * 26, 132, 8, i < p2.wins ? '#ffd166' : 'rgba(255,255,255,0.25)');
  }
  // Timer.
  circle(ctx, 640, 82, 34, 'rgba(10, 6, 20, 0.85)');
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(640, 82, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = world.timer <= 10 && world.phase === PHASE_FIGHT ? '#ef4444' : '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(String(Math.ceil(world.timer)), 640, 93);
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`ROUND ${world.round}`, 640, 132);
}

function banner(ctx, text, sub, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.font = 'bold 96px sans-serif';
  ctx.fillText(text, 640, 330);
  if (sub) {
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, 640, 380);
  }
  ctx.restore();
}

// --- screens ------------------------------------------------------------------

export function drawWorld(ctx, world, t) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  const shakeX = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
  const shakeY = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawSky(ctx, t);
  drawRoof(ctx, t);
  drawProjectiles(ctx, world);
  const order = world.p1.x < world.p2.x ? [world.p1, world.p2] : [world.p2, world.p1];
  drawFighter(ctx, order[0], t);
  drawFighter(ctx, order[1], t);
  drawParticles(ctx, world);
  ctx.restore();
  drawHud(ctx, world);
  if (world.phase === PHASE_INTRO) {
    banner(ctx, `ROUND ${world.round}`, world.round === 1 ? 'First to take two rounds' : '', '#ffffff');
  } else if (world.phase === PHASE_FIGHT && world.phaseT < 0.7) {
    banner(ctx, 'FIGHT!', '', '#ffd166');
  } else if (world.phase === PHASE_ROUND_END) {
    if (world.winner) {
      const how = world.timeUp ? 'TIME UP' : 'K.O.!';
      banner(ctx, how, `${world.winner.def.name} takes round ${world.round}`, world.winner.def.color);
    } else {
      banner(ctx, 'DRAW', 'The round is fought again', '#ffffff');
    }
  } else if (world.phase === PHASE_MATCH_END && world.matchWinner) {
    banner(ctx, `${world.matchWinner.def.name} WINS`, 'Press Enter for a rematch — Esc for the menu', world.matchWinner.def.color);
  }
}

export function drawTitle(ctx, t, world, twoPlayer = false) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSky(ctx, t);
  drawRoof(ctx, t);
  // The two fighters, posed on the roof.
  drawFighter(ctx, { ...world.p1, x: 400, y: FLOOR_Y, facing: 1, state: 'idle', stateT: 0, move: null, moveT: 0, flash: 0 }, t);
  drawFighter(ctx, { ...world.p2, x: 880, y: FLOOR_Y, facing: -1, state: 'idle', stateT: 0, move: null, moveT: 0, flash: 0 }, t);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('T W O   P L A Y E R S  •  O N E   R O O F T O P', 640, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 120px sans-serif';
  ctx.fillText('SENJA DUEL', 640, 280);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#2dd4bf';
  ctx.fillText('BAYU', 470, 330);
  ctx.fillStyle = '#f97316';
  ctx.fillText('AGNI', 810, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText('Wind of the Rooftops', 470, 360);
  ctx.fillText('Ember of the Forge', 810, 360);
  ctx.restore();
  const pulse = 0.6 + Math.sin(t * 4) * 0.4;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 10;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(twoPlayer ? 'Press ENTER to fight  •  2 PLAYERS — press C for 1P vs CPU' : 'Press ENTER to fight  •  1P vs CPU — press C for 2 players', 640, 648);
  ctx.globalAlpha = 1;
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#e5e7eb';
  ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · T uppercut · H special   •   P2: arrows · J jab · K kick · ; uppercut · L special   •   M mute', 640, 686);
  ctx.restore();
}

export function drawSelect(ctx, t, world, sel1, sel2) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSky(ctx, t);
  drawRoof(ctx, t);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText('CHOOSE YOUR FIGHTER', 640, 120);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#e5e7eb';
  ctx.fillText('Player 1 picks with A / D, Player 2 with ← / → — Enter to start', 640, 158);
  const cards = [
    { id: 'bayu', x: 340, fighter: world.p1.def.id === 'bayu' ? world.p1 : world.p2 },
    { id: 'agni', x: 940, fighter: world.p1.def.id === 'agni' ? world.p1 : world.p2 },
  ];
  for (const card of cards) {
    const picked1 = sel1 === card.id;
    const picked2 = sel2 === card.id;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 20, 0.72)';
    ctx.strokeStyle = picked1 || picked2 ? '#ffd166' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = picked1 || picked2 ? 5 : 2;
    ctx.beginPath();
    ctx.roundRect(card.x - 150, 200, 300, 300, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    const def = card.fighter.def;
    ctx.fillStyle = def.color;
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(def.name, card.x, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px sans-serif';
    ctx.fillText(def.title, card.x, 280);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#d1d5db';
    wrapText(ctx, def.desc, card.x, 460, 260, 22);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 18px sans-serif';
    if (picked1 && picked2) ctx.fillText('P1 ✓  •  P2 ✓', card.x, 420);
    else if (picked1) ctx.fillText('P1 ✓', card.x, 420);
    else if (picked2) ctx.fillText('P2 ✓', card.x, 420);
  }
  drawFighter(ctx, { ...cards[0].fighter, x: 340, y: 480, facing: 1, state: 'win', stateT: 0, move: null, moveT: 0, flash: 0 }, t);
  drawFighter(ctx, { ...cards[1].fighter, x: 940, y: 480, facing: -1, state: 'win', stateT: 0, move: null, moveT: 0, flash: 0 }, t);
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = w;
      yy += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}
