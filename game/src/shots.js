// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by the same team brain that plays the live game, so every frame is what a
// short match really looks like — and the same seed always gives the same frame.
import { MATCH } from './config.js';
import { PHASE_GOAL, PHASE_OVER, PHASE_PLAY, createWorld, stepWorld } from './world.js';
import { computeIntents } from './ai.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;
const START_SECONDS = 2;
const PLAY_SECONDS = 47;
const GOAL_LIMIT_SECONDS = 150;
const END_SECONDS = MATCH.lengthSeconds + 1;

/** Simulate `seconds` of play with every player driven by the team brain. */
function simulate(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, STEP, computeIntents(world));
    if (world.phase === PHASE_OVER) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title screen over a fresh kick-off. play: open play midway
 * through the first half. goal: frozen on the GOAL! banner after a goal.
 * end: the full-time screen after a whole match.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    return { screen: world.phase === PHASE_OVER ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'goal') {
    const limit = Math.floor(GOAL_LIMIT_SECONDS / STEP);
    for (let i = 0; i < limit; i += 1) {
      stepWorld(world, STEP, computeIntents(world));
      if (world.phase === PHASE_GOAL) return { screen: SCREEN_GOAL };
      if (world.phase === PHASE_OVER) break;
    }
    // No goal fell in the window: settle for open play instead.
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // Step until the whistle really blows: goal freezes pause the clock,
    // so a fixed number of steps can stop a second short of full time.
    const limit = Math.floor(220 / STEP);
    for (let i = 0; i < limit; i += 1) {
      stepWorld(world, STEP, computeIntents(world));
      if (world.phase === PHASE_OVER) break;
    }
    return { screen: SCREEN_OVER };
  }
  simulate(world, START_SECONDS);
  return { screen: SCREEN_TITLE };
}

/** A world already staged for `name`, for the shot harness. */
export function worldForShot(name, seed = 1) {
  const world = createWorld(seed);
  const staged = stageShot(name, world);
  return { world, screen: staged.screen };
}
