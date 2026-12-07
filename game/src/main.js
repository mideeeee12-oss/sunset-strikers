// Sunset Strikers — the game loop. Owns the screens (title, play, goal,
// full time), the human-controlled Fox, the shot charge, and the sounds
// that answer the simulation's events.
import { KICK, VIEW } from './config.js';
import { createWorld, nearestToBall, PHASE_GOAL, PHASE_OVER, stepWorld } from './world.js';
import { computeIntents, humanIntent } from './ai.js';
import { bindInput, consumePress, endFrame, makeInput, moveDirection, sprintHeld } from './input.js';
import { ensureAudio, makeAudio, playCheer, playClick, playKick, playWhistle } from './audio.js';
import { render, SCREEN_GOAL, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const input = makeInput();
bindInput(input, canvas);
const audio = makeAudio();

let world = createWorld(seed);
let screen = SCREEN_TITLE;
let paused = false;
let charge = 0;
let prevShootHeld = false;
let pendingShoot = 0;
let fullTimeWhistled = false;

/** The Fox the human drives: the owner when the Foxes have it, else the nearest Fox to the ball. */
function pickControlled() {
  const ball = world.ball;
  if (ball.owner && ball.owner.team === 0) return ball.owner;
  return nearestToBall(world, 0);
}

function restartMatch() {
  world = createWorld((Date.now() % 2147483647) || 1);
  screen = SCREEN_PLAY;
  paused = false;
  charge = 0;
  pendingShoot = 0;
  fullTimeWhistled = false;
  ensureAudio(audio);
  playWhistle(audio, false);
}

function currentScreen() {
  if (screen === SCREEN_TITLE) return SCREEN_TITLE;
  if (world.phase === PHASE_OVER) return SCREEN_OVER;
  if (world.phase === PHASE_GOAL) return SCREEN_GOAL;
  if (paused) return SCREEN_PAUSED;
  return SCREEN_PLAY;
}

function handleEvents() {
  for (const event of world.events) {
    if (event === 'kick') playKick(audio, 0.6);
    else if (event === 'steal') playKick(audio, 0.3);
    else if (event.startsWith('goal:')) {
      playCheer(audio);
      playWhistle(audio, false);
    } else if (event === 'fulltime') {
      playWhistle(audio, true);
    }
  }
  world.events.length = 0;
}

function step(dt) {
  if (screen === SCREEN_TITLE) return;
  if (paused) return;
  if (world.phase === PHASE_OVER) return;

  const controlled = pickControlled();
  if (controlled) controlled.controlled = true;
  for (const player of world.players) {
    if (player !== controlled) player.controlled = false;
  }

  // Shooting: holding Space charges, releasing lets fly.
  if (input.shootHeld && world.ball.owner === controlled) {
    charge = Math.min(1, charge + dt / KICK.chargeSeconds);
  }
  if (!input.shootHeld && prevShootHeld && world.ball.owner === controlled && charge > 0.05) {
    pendingShoot = charge;
  }
  if (!input.shootHeld) charge = 0;
  prevShootHeld = input.shootHeld;

  let passPoint = null;
  if (input.passClicked && world.ball.owner === controlled) {
    passPoint = { x: input.mouse.x, y: input.mouse.y };
  } else if (consumePress(input, 'KeyX') && world.ball.owner === controlled) {
    passPoint = {
      x: controlled.x + controlled.fx * 240,
      y: controlled.y + controlled.fy * 240,
    };
  }

  const intents = computeIntents(world);
  if (controlled) {
    const index = world.players.indexOf(controlled);
    intents[index] = humanIntent(
      world,
      controlled,
      moveDirection(input),
      sprintHeld(input),
      pendingShoot > 0,
      pendingShoot,
      passPoint,
    );
  }
  pendingShoot = 0;
  stepWorld(world, dt, intents);
  handleEvents();
}

function frame(now) {
  if (consumePress(input, 'Enter')) {
    if (screen === SCREEN_TITLE || world.phase === PHASE_OVER) {
      playClick(audio);
      restartMatch();
    }
  }
  if (consumePress(input, 'KeyP') && screen !== SCREEN_TITLE && world.phase !== PHASE_OVER) {
    paused = !paused;
    playClick(audio);
  }
  if (consumePress(input, 'KeyM')) {
    audio.muted = !audio.muted;
  }
  if (screen === SCREEN_TITLE) ensureAudio(audio);

  let accumulator = frame.accumulator ?? 0;
  const last = frame.last ?? now;
  frame.last = now;
  accumulator += Math.min(0.1, (now - last) / 1000);
  while (accumulator >= STEP) {
    step(STEP);
    accumulator -= STEP;
  }
  frame.accumulator = accumulator;

  const ui = {
    screen: currentScreen(),
    controlled: screen === SCREEN_TITLE ? world.ball.owner : pickControlled(),
    charge,
    now,
    cheerUntil: audio.cheerUntil,
  };
  render(ctx, world, ui);
  endFrame(input);
  requestAnimationFrame(frame);
}

// A screenshot scene is staged once and frozen: no loop, no input.
if (shotName) {
  const staged = stageShot(shotName, world);
  const controlled = staged.screen === SCREEN_TITLE ? world.ball.owner : pickControlled();
  render(ctx, world, {
    screen: staged.screen,
    controlled,
    charge: 0,
    now: 1000,
    cheerUntil: staged.screen === SCREEN_GOAL ? 5000 : 0,
  });
} else {
  requestAnimationFrame(frame);
}
