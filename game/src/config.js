// Sunset Strikers — configuration: pitch, teams, timing, tuning.
// One match lasts two minutes of real play; everything here is a plain
// number so the rules can be retuned without touching the simulation.
export const VIEW = { width: 1280, height: 800 };

export const HUD = { height: 64 };

export const PITCH = {
  x: 90,
  y: 124,
  width: 1100,
  height: 596,
  lineWidth: 3,
  goalMouth: 170,
  goalDepth: 30,
  centerRadius: 80,
  boxWidth: 150,
  boxHeight: 320,
  arcRadius: 90,
};

export const MATCH = {
  /** Real seconds of play in one match. */
  lengthSeconds: 120,
  /** Seconds the GOAL! banner freezes play. */
  goalFreezeSeconds: 2.6,
  /** Seconds the kick-off flash shows. */
  kickoffSeconds: 1.2,
};

export const BALL = {
  radius: 9,
  friction: 0.985,
  /** Per-step velocity retained while rolling. */
  stopSpeed: 6,
  /** Gravity applied to the ball's height each step. */
  gravity: 0.55,
  /** How high a full-power shot lifts the ball. */
  shotLift: 7.5,
  /** A pass never lifts the ball this high. */
  passLift: 1.2,
};

export const PLAYER = {
  radius: 15,
  /** Base top speed, pixels per second. */
  speed: 250,
  /** Sprint multiplies top speed while stamina lasts. */
  sprintMultiplier: 1.45,
  /** Acceleration toward the wanted velocity, per second. */
  accel: 1500,
  /** Stamina drained per second of sprinting (0..100). */
  staminaDrain: 34,
  /** Stamina recovered per second while not sprinting. */
  staminaRegain: 20,
  /** Stamina needed before sprinting can start again. */
  staminaFloor: 12,
};

export const KICK = {
  /** Shot speed at full charge, pixels per second. */
  shotSpeed: 780,
  /** Shot speed at a tap. */
  shotMinSpeed: 420,
  /** Seconds to reach a full charge. */
  chargeSeconds: 0.9,
  /** Pass speed, pixels per second. */
  passSpeed: 520,
  /** How close the ball must be to be collected, in pixels. */
  collectRadius: 26,
  /** Steps between steal attempts by one defender. */
  stealCooldownSteps: 45,
};

export const TEAMS = [
  {
    id: 'foxes',
    name: 'Ember Foxes',
    short: 'FOX',
    kit: '#ff7a1a',
    kitDark: '#c85a00',
    trim: '#ffe08a',
    /** Attacks toward +x (the right-hand goal). */
    attack: 1,
  },
  {
    id: 'gulls',
    name: 'Harbor Gulls',
    short: 'GUL',
    kit: '#17b6b6',
    kitDark: '#0d7d7d',
    trim: '#d8fff6',
    /** Attacks toward -x (the left-hand goal). */
    attack: -1,
  },
];

/** Formation spots, as fractions of the pitch, from each team's own goal. */
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.26 },
  { role: 'DF', x: 0.24, y: 0.74 },
  { role: 'FW', x: 0.48, y: 0.32 },
  { role: 'FW', x: 0.48, y: 0.68 },
];

export const CROWD = {
  /** Rows of spectators drawn in the stands around the pitch. */
  rows: 3,
  dotGap: 26,
  palette: ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff', '#ffffff'],
};
