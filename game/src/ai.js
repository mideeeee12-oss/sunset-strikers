// Team intelligence: pressing, support runs, shooting, passing and the
// goalkeeper. The same brain drives the opponents, the team-mates of the
// human player, and the autopilot that stages the screenshot scenes.
import { KICK, PITCH, PLAYER, TEAMS } from './config.js';
import { attackGoal, distance, nearestToBall, teamPlayers } from './world.js';

const PRESS_DISTANCE = 320;
const SHOOT_DISTANCE = 300;

/** One intent per player: { mx, my, sprint, shoot, shootPower, passX, passY }. */
export function computeIntents(world) {
  return world.players.map((player) => intentFor(world, player));
}

function intentFor(world, player) {
  const ball = world.ball;
  const ownGoal = attackGoal(1 - player.team);
  const theirGoal = attackGoal(player.team);

  if (ball.owner === player) return ownerIntent(world, player, theirGoal);
  if (ball.owner && ball.owner.team === player.team) return supportIntent(world, player);
  if (ball.owner && ball.owner.team !== player.team) return defendIntent(world, player, ball.owner, ownGoal);
  return chaseIntent(world, player);
}

/** The player with the ball: dribble, shoot in range, pass when pressed. */
function ownerIntent(world, player, theirGoal) {
  const ball = world.ball;
  const goalDistance = distance(player, theirGoal);
  const nearestFoe = nearestFoeDistance(world, player);
  const intent = { mx: 0, my: 0, sprint: false, shoot: false, shootPower: 0 };

  if (player.role === 'GK') {
    const mate = bestPassTarget(world, player);
    if (mate) {
      intent.passX = mate.x;
      intent.passY = mate.y;
    }
    return intent;
  }
  if (goalDistance < SHOOT_DISTANCE && nearestFoe > 26) {
    intent.shoot = true;
    intent.shootPower = Math.min(1, 0.45 + (1 - goalDistance / SHOOT_DISTANCE) * 0.55);
    return intent;
  }
  if (nearestFoe < 42) {
    const mate = bestPassTarget(world, player);
    if (mate && distance(mate, player) > 60) {
      intent.passX = mate.x;
      intent.passY = mate.y;
      return intent;
    }
  }
  const target = { x: theirGoal.x, y: theirGoal.y + (player.y - theirGoal.y) * 0.25 };
  return moveToward(player, target, goalDistance > 200);
}

/** A team-mate without the ball: hold a support spot, shifted toward play. */
function supportIntent(world, player) {
  const ball = world.ball;
  const ballBias = 0.35;
  const x = player.homeX + (ball.x - player.homeX) * ballBias;
  let y = player.homeY + (ball.y - player.homeY) * ballBias;
  if (player.role === 'GK') {
    y = PITCH.y + PITCH.height / 2 + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.3;
    return moveToward(player, { x: player.homeX, y }, false);
  }
  // Forwards push up when their team has the ball; defenders stay home.
  const push = player.role === 'FW' ? TEAMS[player.team].attack * 70 : 0;
  return moveToward(player, { x: x + push, y }, false);
}

/** The other team has the ball: press it, cover the goal, mark up. */
function defendIntent(world, player, carrier, ownGoal) {
  const ball = world.ball;
  if (player.role === 'GK') return keeperIntent(world, player, ownGoal);
  const nearest = nearestToBall(world, player.team);
  if (nearest === player) {
    const d = distance(player, carrier);
    return moveToward(player, carrier, d > 120);
  }
  // Everyone else drops between the ball and their own goal.
  const x = player.homeX + (ball.x - player.homeX) * 0.55;
  const y = player.homeY + (ball.y - player.homeY) * 0.55;
  const goalSideX = ownGoal.x + (x - ownGoal.x) * 0.4;
  return moveToward(player, { x: goalSideX, y }, false);
}

/** The ball is loose: the nearest player of each team chases it. */
function chaseIntent(world, player) {
  const ball = world.ball;
  if (player.role === 'GK') {
    const ownGoal = attackGoal(1 - player.team);
    return keeperIntent(world, player, ownGoal);
  }
  const nearest = nearestToBall(world, player.team);
  if (nearest === player) {
    const d = distance(player, ball);
    return moveToward(player, ball, d > 140);
  }
  const x = player.homeX + (ball.x - player.homeX) * 0.4;
  const y = player.homeY + (ball.y - player.homeY) * 0.4;
  return moveToward(player, { x, y }, false);
}

/** The keeper shadows the ball along the line and rushes a close ball. */
function keeperIntent(world, player, ownGoal) {
  const ball = world.ball;
  const centreY = PITCH.y + PITCH.height / 2;
  const ballClose = distance(player, ball) < 230;
  const targetY = centreY + (ball.y - centreY) * (ballClose ? 0.85 : 0.45);
  const mouthTop = PITCH.y + (PITCH.height - 170) / 2 + 24;
  const mouthBottom = PITCH.y + (PITCH.height + 170) / 2 - 24;
  const clampedY = Math.min(mouthBottom, Math.max(mouthTop, targetY));
  const rush = ballClose ? TEAMS[player.team].attack * -26 : 0;
  return moveToward(player, { x: player.homeX + rush, y: clampedY }, ballClose);
}

function moveToward(player, target, sprint) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) return { mx: 0, my: 0, sprint: false, shoot: false, shootPower: 0 };
  return {
    mx: dx / d,
    my: dy / d,
    sprint: sprint && player.stamina > 25,
    shoot: false,
    shootPower: 0,
  };
}

function nearestFoeDistance(world, player) {
  let best = Infinity;
  for (const foe of world.players) {
    if (foe.team === player.team) continue;
    best = Math.min(best, distance(foe, player));
  }
  return best;
}

/** The most open team-mate, preferring one further up the pitch. */
function bestPassTarget(world, player) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teamPlayers(world, player.team)) {
    if (mate === player) continue;
    let foeDistance = Infinity;
    for (const foe of world.players) {
      if (foe.team === player.team) continue;
      foeDistance = Math.min(foeDistance, distance(foe, mate));
    }
    const forward = (mate.x - player.x) * TEAMS[player.team].attack;
    const score = foeDistance + forward * 0.4 - distance(mate, player) * 0.15;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** The human player's intent from keyboard and mouse, for the controlled player. */
export function humanIntent(world, player, move, sprint, shoot, shootPower, passPoint) {
  const intent = {
    mx: move ? move.x : 0,
    my: move ? move.y : 0,
    sprint: sprint && player.stamina > 0,
    shoot: false,
    shootPower: 0,
  };
  if (world.ball.owner !== player) return intent;
  if (shoot) {
    intent.shoot = true;
    intent.shootPower = shootPower;
    return intent;
  }
  if (passPoint) {
    // Pass toward the click: lead the best team-mate near that line.
    let best = null;
    let bestAngle = Infinity;
    for (const mate of teamPlayers(world, player.team)) {
      if (mate === player) continue;
      const toMate = Math.atan2(mate.y - player.y, mate.x - player.x);
      const toClick = Math.atan2(passPoint.y - player.y, passPoint.x - player.x);
      let diff = Math.abs(toMate - toClick);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      if (diff < bestAngle) {
        bestAngle = diff;
        best = mate;
      }
    }
    if (best && bestAngle < 1.1) {
      intent.passX = best.x;
      intent.passY = best.y;
    } else {
      intent.passX = passPoint.x;
      intent.passY = passPoint.y;
    }
  }
  return intent;
}
