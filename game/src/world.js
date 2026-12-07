// The match simulation: players, the ball, goals, the clock and restarts.
// Everything runs in pixels and seconds with a fixed step, so a screenshot
// scene can replay the same seconds and land on the same frame.
import { BALL, FORMATION, KICK, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { makeRandom } from './random.js';

export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_OVER = 'over';

const STEP_DAMPING = 1.1;
const CROSSBAR_HEIGHT = 70;

/** A fresh match. `seed` fixes every random choice the simulation makes. */
export function createWorld(seed = 1) {
  const random = makeRandom(seed);
  const world = {
    random,
    time: 0,
    score: [0, 0],
    phase: PHASE_PLAY,
    goalFreeze: 0,
    kickoffFlash: 0,
    kickoffTeam: 0,
    lastTouch: 0,
    events: [],
    players: [],
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, noCollectSteps: 0, lastKicker: null },
  };
  for (let team = 0; team < 2; team += 1) {
    for (let index = 0; index < FORMATION.length; index += 1) {
      world.players.push(makePlayer(world, team, index));
    }
  }
  resetKickoff(world, 0);
  return world;
}

function makePlayer(world, team, index) {
  const spot = FORMATION[index];
  const attack = TEAMS[team].attack;
  const homeX = PITCH.x + (attack === 1 ? spot.x : 1 - spot.x) * PITCH.width;
  const homeY = PITCH.y + spot.y * PITCH.height;
  return {
    team,
    index,
    role: spot.role,
    x: homeX,
    y: homeY,
    vx: 0,
    vy: 0,
    fx: attack,
    fy: 0,
    homeX,
    homeY,
    stamina: 100,
    sprintLock: false,
    stealCooldown: 0,
    controlled: false,
    number: index + 1,
  };
}

/** Put both teams on their formation spots and give `team` the kick-off. */
export function resetKickoff(world, team) {
  world.kickoffTeam = team;
  for (const player of world.players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.fx = TEAMS[player.team].attack;
    player.fy = 0;
    player.stealCooldown = 0;
  }
  const kicker = world.players.find((p) => p.team === team && p.role === 'FW');
  world.ball.x = PITCH.x + PITCH.width / 2;
  world.ball.y = PITCH.y + PITCH.height / 2;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.owner = kicker;
  world.ball.noCollectSteps = 0;
  world.ball.lastKicker = null;
  world.lastTouch = team;
  world.kickoffFlash = MATCH.kickoffSeconds;
}

/** The goal a team attacks: its centre and the line the ball must cross. */
export function attackGoal(team) {
  const attack = TEAMS[team].attack;
  const x = attack === 1 ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

export function goalMouthTop() {
  return PITCH.y + (PITCH.height - PITCH.goalMouth) / 2;
}

export function goalMouthBottom() {
  return PITCH.y + (PITCH.height + PITCH.goalMouth) / 2;
}

export function teamPlayers(world, team) {
  return world.players.filter((p) => p.team === team);
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The outfield player of `team` nearest the ball. */
export function nearestToBall(world, team) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of teamPlayers(world, team)) {
    if (player.role === 'GK') continue;
    const d = distance(player, world.ball);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

function clampToPitch(player) {
  player.x = Math.min(PITCH.x + PITCH.width - 4, Math.max(PITCH.x + 4, player.x));
  player.y = Math.min(PITCH.y + PITCH.height - 4, Math.max(PITCH.y + 4, player.y));
}

/**
 * Advance the world one step. `intents` holds one entry per player:
 * { mx, my, sprint, shoot, shootPower, passX, passY } — a null entry means
 * "stand on the spot". Events of the step land in world.events.
 */
export function stepWorld(world, dt, intents) {
  world.events.length = 0;
  if (world.phase === PHASE_OVER) return;
  if (world.phase === PHASE_GOAL) {
    world.goalFreeze -= dt;
    if (world.goalFreeze <= 0) {
      world.phase = PHASE_PLAY;
      resetKickoff(world, 1 - world.lastTouch);
    }
    return;
  }
  world.time += dt;
  if (world.kickoffFlash > 0) world.kickoffFlash -= dt;
  if (world.time >= MATCH.lengthSeconds) {
    world.time = MATCH.lengthSeconds;
    world.phase = PHASE_OVER;
    world.events.push('fulltime');
    return;
  }

  const ball = world.ball;
  if (ball.noCollectSteps > 0) ball.noCollectSteps -= 1;

  for (let i = 0; i < world.players.length; i += 1) {
    const player = world.players[i];
    const intent = intents[i] ?? null;
    if (player.stealCooldown > 0) player.stealCooldown -= 1;
    let wantX = 0;
    let wantY = 0;
    let sprinting = false;
    if (intent && (intent.mx !== 0 || intent.my !== 0)) {
      wantX = intent.mx;
      wantY = intent.my;
      const length = Math.hypot(wantX, wantY) || 1;
      wantX /= length;
      wantY /= length;
      player.fx = wantX;
      player.fy = wantY;
      sprinting = Boolean(intent.sprint) && player.stamina > 0 && !player.sprintLock;
    }
    if (sprinting) {
      player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
      if (player.stamina <= 0) player.sprintLock = true;
    } else {
      player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegain * dt);
      if (player.stamina > PLAYER.staminaFloor) player.sprintLock = false;
    }
    const top = PLAYER.speed * (sprinting ? PLAYER.sprintMultiplier : 1);
    const targetVx = wantX * top;
    const targetVy = wantY * top;
    const blend = Math.min(1, 12 * dt);
    player.vx += (targetVx - player.vx) * blend;
    player.vy += (targetVy - player.vy) * blend;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    clampToPitch(player);

    if (intent && ball.owner === player) {
      if (intent.shoot) {
        shootBall(world, player, intent.shootPower ?? 0.5);
      } else if (intent.passX !== undefined) {
        passBall(world, player, intent.passX, intent.passY);
      }
    }
  }

  // A defender close to the carrier can win the ball, with a cooldown so
  // one tackle does not instantly turn into another.
  if (ball.owner) {
    const carrier = ball.owner;
    for (const player of world.players) {
      if (player.team === carrier.team || player.stealCooldown > 0) continue;
      if (distance(player, carrier) < PLAYER.radius + 12) {
        ball.owner = player;
        player.stealCooldown = KICK.stealCooldownSteps;
        world.lastTouch = player.team;
        world.events.push('steal');
        break;
      }
    }
  }

  // Ball physics.
  if (ball.owner) {
    const carrier = ball.owner;
    ball.x = carrier.x + carrier.fx * (PLAYER.radius + BALL.radius + 2);
    ball.y = carrier.y + carrier.fy * (PLAYER.radius + BALL.radius + 2);
    ball.z = 0;
    ball.vx = carrier.vx;
    ball.vy = carrier.vy;
    ball.vz = 0;
  } else {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    if (ball.z > 0 || ball.vz > 0) ball.vz -= 900 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (ball.vz < 0) ball.vz = 0;
    }
    const damping = Math.exp(-(ball.z > 0 ? 0.25 : STEP_DAMPING) * dt);
    ball.vx *= damping;
    ball.vy *= damping;
    if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed && ball.z === 0) {
      ball.vx = 0;
      ball.vy = 0;
    }
    // A loose ball close to a player is collected.
    if (ball.noCollectSteps === 0) {
      for (const player of world.players) {
        if (player === ball.lastKicker) continue;
        if (ball.z < 34 && distance(player, ball) < KICK.collectRadius) {
          ball.owner = player;
          world.lastTouch = player.team;
          world.events.push('collect');
          break;
        }
      }
    }
  }

  checkLines(world);
}

function shootBall(world, player, power) {
  const goal = attackGoal(player.team);
  const dx = goal.x - world.ball.x;
  const dy = goal.y - world.ball.y + (world.random() - 0.5) * 90;
  const length = Math.hypot(dx, dy) || 1;
  const speed = KICK.shotMinSpeed + (KICK.shotSpeed - KICK.shotMinSpeed) * power;
  const ball = world.ball;
  ball.owner = null;
  ball.vx = (dx / length) * speed;
  ball.vy = (dy / length) * speed;
  ball.vz = BALL.shotLift * 34 * power;
  ball.noCollectSteps = 14;
  ball.lastKicker = player;
  world.lastTouch = player.team;
  world.events.push('kick');
}

function passBall(world, player, targetX, targetY) {
  const ball = world.ball;
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) return;
  ball.owner = null;
  ball.vx = (dx / length) * KICK.passSpeed;
  ball.vy = (dy / length) * KICK.passSpeed;
  ball.vz = BALL.passLift * 20;
  ball.noCollectSteps = 8;
  ball.lastKicker = player;
  world.lastTouch = player.team;
  world.events.push('kick');
}

/** Goals, goal kicks and kick-ins after the ball has moved. */
function checkLines(world) {
  const ball = world.ball;
  if (ball.owner) return;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const inMouth = ball.y > goalMouthTop() && ball.y < goalMouthBottom();

  if ((ball.x < left - 4 || ball.x > right + 4) && inMouth && ball.z < CROSSBAR_HEIGHT) {
    const scoringTeam = ball.x < left ? 1 : 0;
    world.score[scoringTeam] += 1;
    world.phase = PHASE_GOAL;
    world.goalFreeze = MATCH.goalFreezeSeconds;
    world.lastTouch = scoringTeam;
    world.events.push(`goal:${scoringTeam}`);
    return;
  }
  if (ball.x < left - PITCH.goalDepth || ball.x > right + PITCH.goalDepth) {
    // Behind the goal: a goal kick for the defending side.
    const defending = ball.x < left ? 0 : 1;
    const keeper = world.players.find((p) => p.team === defending && p.role === 'GK');
    ball.x = keeper.x + TEAMS[defending].attack * 40;
    ball.y = keeper.y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.owner = keeper;
    ball.noCollectSteps = 0;
    world.events.push('goalkick');
    return;
  }
  if (ball.y < top - 4 || ball.y > bottom + 4) {
    // Over the touchline: a kick-in for the team that did not touch it last.
    const team = 1 - world.lastTouch;
    const spotX = Math.min(right - 30, Math.max(left + 30, ball.x));
    const spotY = ball.y < top ? top + 16 : bottom - 16;
    const taker = nearestToBall(world, team);
    ball.x = spotX;
    ball.y = spotY;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    if (taker) {
      taker.x = spotX;
      taker.y = spotY + (ball.y < top + 30 ? 24 : -24);
      ball.owner = taker;
    }
    ball.noCollectSteps = 0;
    world.events.push('kickin');
  }
}

/** "MM:SS" for the match clock. */
export function clockText(world) {
  const total = Math.floor(world.time);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** The team currently winning, or -1 for a draw. */
export function leader(world) {
  if (world.score[0] === world.score[1]) return -1;
  return world.score[0] > world.score[1] ? 0 : 1;
}
