// Senja Duel — shared constants and the two fighters' movesets.
// Bayu (wind, teal, fast) and Agni (fire, red, heavy) are original
// characters created for this game. Every number here is a design
// decision: reach, damage, startup and recovery differ per move so
// each attack has a job — jab to poke, kick to space, sweep to punish
// a whiff, and the special to spend the meter you earned.

export const VIEW = { width: 1280, height: 720 };
export const FLOOR_Y = 600;
export const STAGE = { left: 60, right: 1220 };
export const STEP = 1 / 60;
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const GRAVITY = 2600;
export const WALK_SPEED = 300;
export const JUMP_SPEED = 980;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const HITSTOP_LIGHT = 0.045;
export const HITSTOP_HEAVY = 0.09;

// A move: how far it reaches, how hard it hits, and how long the
// attacker is committed. startup frames before it can hit, active
// frames while its hitbox is out, recovery frames before the fighter
// can act again. All in seconds at 60 steps a second.
export const MOVES = {
  jab:    { name: 'Jab',    reach: 78,  damage: 5,  startup: 0.06, active: 0.05, recovery: 0.12, hitstun: 0.22, blockstun: 0.14, knock: 120,  air: false, crouch: false },
  kick:   { name: 'Kick',   reach: 118, damage: 8,  startup: 0.13, active: 0.06, recovery: 0.22, hitstun: 0.30, blockstun: 0.18, knock: 200,  air: false, crouch: false },
  sweep:  { name: 'Sweep',  reach: 148, damage: 10, startup: 0.22, active: 0.06, recovery: 0.32, hitstun: 0.42, blockstun: 0.22, knock: 320,  air: false, crouch: true },
  upper:  { name: 'Upper',  reach: 92,  damage: 12, startup: 0.16, active: 0.07, recovery: 0.30, hitstun: 0.38, blockstun: 0.20, knock: 260,  air: false, crouch: false, launch: 620 },
  airkick:{ name: 'Air Kick', reach: 100, damage: 9, startup: 0.05, active: 0.20, recovery: 0.10, hitstun: 0.32, blockstun: 0.18, knock: 220, air: true, crouch: false },
};

// Per-fighter flavour: the same move table, tuned. Bayu is quicker
// and reaches further with his kicks; Agni hits harder up close.
export const FIGHTERS = {
  bayu: {
    id: 'bayu',
    name: 'BAYU',
    title: 'Wind of the Rooftops',
    color: '#2dd4bf',
    dark: '#0f766e',
    accent: '#f0fdfa',
    speed: 1.12,
    jump: 1.05,
    damage: 0.95,
    desc: 'Fast feet, long kicks. Keeps you at the end of his reach.',
    moves: { jab: { ...MOVES.jab }, kick: { ...MOVES.kick, reach: 132 }, sweep: { ...MOVES.sweep, reach: 158 }, upper: { ...MOVES.upper, damage: 11 }, airkick: { ...MOVES.airkick } },
    special: { name: 'Gale Slash', reach: 0, damage: 12, startup: 0.28, active: 0.05, recovery: 0.38, speed: 720, size: 34 },
  },
  agni: {
    id: 'agni',
    name: 'AGNI',
    title: 'Ember of the Forge',
    color: '#f97316',
    dark: '#9a3412',
    accent: '#fff7ed',
    speed: 0.92,
    jump: 0.95,
    damage: 1.12,
    desc: 'Slow steps, heavy hands. One clean uppercut ends the round.',
    moves: { jab: { ...MOVES.jab, damage: 6 }, kick: { ...MOVES.kick, damage: 9 }, sweep: { ...MOVES.sweep, damage: 11 }, upper: { ...MOVES.upper, damage: 14 }, airkick: { ...MOVES.airkick, damage: 10 } },
    special: { name: 'Ember Wave', reach: 0, damage: 14, startup: 0.32, active: 0.05, recovery: 0.42, speed: 560, size: 44 },
  },
};

export const FIGHTER_IDS = ['bayu', 'agni'];

// Keyboard map. P1 on the left hand, P2 on the right hand.
export const CONTROLS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', down: 'KeyS', jab: 'KeyF', kick: 'KeyG', special: 'KeyH', upper: 'KeyT' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', down: 'ArrowDown', jab: 'KeyJ', kick: 'KeyK', special: 'KeyL', upper: 'Semicolon' },
};

export const CONTROL_LABELS = {
  p1: ['A / D — move', 'W — jump', 'S — crouch / block', 'F — jab', 'G — kick', 'T — uppercut', 'H — special (50 meter)'],
  p2: ['← / → — move', '↑ — jump', '↓ — crouch / block', 'J — jab', 'K — kick', '; — uppercut', 'L — special (50 meter)'],
};
