// Cinder Clash — tuning constants, the fighter roster and the stage list.
// Everything a designer would tweak lives here so the engine never has to
// hard-code a character's numbers.

export const VIEW = { W: 1280, H: 720 };
export const ARENA = { FLOOR_Y: 612, LEFT: 70, RIGHT: 1210, GRAVITY: 2400 };
export const FIGHT = {
  ROUND_TIME: 60,
  ROUNDS_TO_WIN: 2,
  MAX_HP: 100,
  MAX_METER: 100,
  METER_PER_HIT_DEALT: 9,
  METER_PER_HIT_TAKEN: 6,
  SPECIAL_COST: 50,
  HITSTOP_LIGHT: 0.045,
  HITSTOP_HEAVY: 0.09,
  CHIP_DAMAGE: 2,
  WALK_SPEED: 265,
  DASH_SPEED: 640,
  JUMP_SPEED: 880,
};

// A fighter definition: movement and health numbers plus the shape of each
// attack. Durations are in seconds; ranges in pixels from the fighter's
// centre; damage in hit points.
export const ROSTER = [
  {
    id: 'ash',
    name: 'ASH',
    title: 'The Ember Brawler',
    quote: 'Every spark remembers the fire.',
    speed: 1.0,
    jump: 1.0,
    hp: 100,
    power: 1.0,
    palette: { skin: '#e8a06a', cloth: '#c33d1e', trim: '#ffb35c', glow: '#ff7a1a', dark: '#5e1a08' },
    special: { name: 'Cinder Rush', blurb: 'A lunging three-hit ember combo.' },
    moves: {
      punch: { damage: 6, range: 78, startup: 0.07, active: 0.08, recover: 0.13, knock: 120, hitstop: 0.05 },
      kick: { damage: 10, range: 102, startup: 0.11, active: 0.09, recover: 0.2, knock: 260, hitstop: 0.08 },
      special: { damage: 7, range: 86, startup: 0.12, active: 0.42, recover: 0.3, knock: 200, hitstop: 0.07, hits: 3 },
    },
  },
  {
    id: 'flint',
    name: 'FLINT',
    title: 'The Mountain Anvil',
    quote: 'Stone does not hurry. Stone wins.',
    speed: 0.78,
    jump: 0.88,
    hp: 118,
    power: 1.28,
    palette: { skin: '#b98d5f', cloth: '#4d5a6b', trim: '#9fb4c7', glow: '#7fd4ff', dark: '#232c38' },
    special: { name: 'Quake Slam', blurb: 'An overhead slam that shakes the ground.' },
    moves: {
      punch: { damage: 8, range: 74, startup: 0.1, active: 0.08, recover: 0.18, knock: 160, hitstop: 0.06 },
      kick: { damage: 14, range: 96, startup: 0.15, active: 0.1, recover: 0.26, knock: 340, hitstop: 0.1 },
      special: { damage: 20, range: 110, startup: 0.22, active: 0.12, recover: 0.42, knock: 520, hitstop: 0.12, hits: 1 },
    },
  },
  {
    id: 'gale',
    name: 'GALE',
    title: 'The Storm Duelist',
    quote: 'You cannot hit the wind.',
    speed: 1.28,
    jump: 1.12,
    hp: 88,
    power: 0.86,
    palette: { skin: '#d9b48f', cloth: '#1f7a5c', trim: '#8ff5c8', glow: '#46e0a0', dark: '#0a3d2c' },
    special: { name: 'Cyclone Kick', blurb: 'A spinning advance that hits twice.' },
    moves: {
      punch: { damage: 5, range: 72, startup: 0.05, active: 0.07, recover: 0.1, knock: 100, hitstop: 0.04 },
      kick: { damage: 8, range: 96, startup: 0.09, active: 0.08, recover: 0.16, knock: 220, hitstop: 0.07 },
      special: { damage: 8, range: 92, startup: 0.1, active: 0.34, recover: 0.26, knock: 180, hitstop: 0.06, hits: 2 },
    },
  },
  {
    id: 'lumen',
    name: 'LUMEN',
    title: 'The Prism Sage',
    quote: 'Light bends. So do I.',
    speed: 0.94,
    jump: 1.02,
    hp: 92,
    power: 0.94,
    palette: { skin: '#eec39a', cloth: '#6a3fb5', trim: '#e0b3ff', glow: '#c77dff', dark: '#2c1650' },
    special: { name: 'Prism Bolt', blurb: 'A bolt of folded light, thrown far.' },
    moves: {
      punch: { damage: 5, range: 76, startup: 0.06, active: 0.07, recover: 0.12, knock: 110, hitstop: 0.05 },
      kick: { damage: 9, range: 100, startup: 0.12, active: 0.09, recover: 0.19, knock: 240, hitstop: 0.07 },
      special: { damage: 16, range: 560, startup: 0.16, active: 0.1, recover: 0.34, knock: 300, hitstop: 0.09, hits: 1, projectile: true },
    },
  },
];

export const STAGES = [
  {
    id: 'forge',
    name: 'EMBER FORGE',
    sub: 'Where blades are born',
    sky: ['#1c0f16', '#3a1410', '#571f0d'],
    floor: '#2b1a12',
    floorLine: '#ff7a1a',
    accent: '#ff9a3d',
    embers: true,
    rain: false,
  },
  {
    id: 'pier',
    name: 'STORM PIER',
    sub: 'Rain on the old boards',
    sky: ['#0a1220', '#14263e', '#1d3a56'],
    floor: '#1a2230',
    floorLine: '#7fd4ff',
    accent: '#8fd8ff',
    embers: false,
    rain: true,
  },
];

// Difficulty knobs for the CPU opponent.
export const CPU_LEVELS = [
  { id: 'easy', name: 'EASY', reaction: 0.55, aggression: 0.35, blockChance: 0.12, mistake: 0.3 },
  { id: 'normal', name: 'NORMAL', reaction: 0.32, aggression: 0.55, blockChance: 0.28, mistake: 0.15 },
  { id: 'hard', name: 'HARD', reaction: 0.16, aggression: 0.75, blockChance: 0.45, mistake: 0.05 },
];
