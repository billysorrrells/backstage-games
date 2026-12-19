// Shared constants. No DOM access in here, so the simulation can run headless.

export const W = 1280;
export const H = 720;
export const TILE = 40;
export const COLS = W / TILE; // 32
export const ROWS = H / TILE; // 18
export const HUD_H = 40;
// The playable part of the yard, in tiles (inclusive). Everything outside is
// border scenery: the house wall along the top, trees and fences on the sides.
export const PLAY = { c0: 2, c1: 29, r0: 2, r1: 16 };
export const PLAY_RECT = { x0: PLAY.c0 * TILE, y0: PLAY.r0 * TILE, x1: (PLAY.c1 + 1) * TILE, y1: (PLAY.r1 + 1) * TILE };
export const CHAR_H = 84; // on-screen height of a full-size standing character

export const TEAMS = [
  { name: 'Red', color: '#ff3c51', dark: '#9c2b30', light: '#ffc9cb' },
  { name: 'Blue', color: '#19bdf6', dark: '#1e4fae', light: '#c5dcff' },
  { name: 'Green', color: '#2eca97', dark: '#1d6b45', light: '#bdebd3' },
  { name: 'Gold', color: '#ffbe22', dark: '#9c6a06', light: '#ffe6a8' },
];

export const starterWallMeltAt = (roundSeconds) => roundSeconds > 0 ? roundSeconds / 3 : null;
export const YARDS = [
  { id: 'day', name: 'Day', bg: 'yard' },
  { id: 'night', name: 'Night', bg: 'yard_night' },
  { id: 'pond', name: 'Frozen Pond', bg: 'yard_pond' },
];
export const MODES = [
  { id: 'classic', name: 'Snowball Fight', desc: 'Freeze the others until they run out of lives.' },
  { id: 'siege', name: 'Castle Attack', desc: 'No lives. Knock down every other castle to win.' },
  { id: 'coop', name: 'Snowman Invasion', desc: 'Everyone together, defending one castle from waves of snowmen.' },
];
export const CPU_LEVELS = [
  { id: 'easy', name: 'Easy', skill: 0.15 },
  { id: 'normal', name: 'Normal', skill: 0.5 },
  { id: 'hard', name: 'Hard', skill: 0.9 },
];
export const DEFAULT_SETTINGS = { lives: 3, time: 180, yard: 'day', mode: 'classic', cpu: 'normal' };

// The slippery part of the Frozen Pond yard (an ellipse, in game pixels).
export const POND = { x: 640, y: 380, rx: 300, ry: 170 };
// The invading snowmen in Snowman Invasion play as this team.
export const INVADERS = 9;
export const INVADER_TEAM = { name: 'Snowmen', color: '#4f8fa8', dark: '#28566b', light: '#d5e8f0' };
export const PRESENT_HINT = 'Walk over presents to pick them up';

// Tuning knobs.
export const T = {
  playerSpeed: 200,
  playerRadius: 14,
  throwPoseTime: 0.22,
  ballSpeed: 560,
  ballRange: 520,
  ballRadius: 6,
  aimAssistDeg: 24,
  hitsToFreeze: 3,
  freezeTime: 3,
  invulnTime: 2,
  hitDecayTime: 5,
  blockHp: 3,
  reinforcedBlockHp: 5,
  fortHp: 25,
  fortRadius: 18,
  specialCd: 12, // seconds to charge a special
  specialStart: 8, // charge everyone starts the round with
  sickTime: 3.5,
  danceTime: 2.5,
  timeoutTime: 3,
  // thawing
  mateThaw: 4, // a teammate standing beside you thaws you this many times faster
  mateRange: 46,
  siegeFreeze: 8, // Castle Attack / Snowman Invasion: seconds as a snowman if nobody helps
  snowmanSpeed: 70, // ...during which you can waddle (touch your castle to thaw)
  siegeFortHp: 40,
  // presents
  presentFirst: 8,
  presentEvery: 13,
  presentMax: 3,
  presentLife: 25,
  skateTime: 8,
  skateMul: 1.5,
  iceGrip: 1.8, // how quickly you can change speed on the pond; lower = more slippery
  mustardGrip: 2.2,
  mustardRecovery: 0.35,
  // Snowman Invasion
  coopFortHp: 60,
  minionSpeed: 105,
  minionHits: 2,
  minionMax: 12,
  waveEvery: 24,
  waveGap: 7, // pause after a wave is cleared
};

export const PRESENTS = {
  cocoa: { name: 'Hot Cocoa', desc: 'Clears hits and sickness. Brief shield!' },
  shovel: { name: 'Snow Shovel', desc: 'Reinforces the next wall you build or repair' },
  giant: { name: 'Giant Snowball', desc: 'Use your regular Throw to launch it' },
  skates: { name: 'Skates', desc: `Move faster for ${T.skateTime} seconds` },
};
