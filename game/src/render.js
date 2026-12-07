// Everything the eye sees: the sunset stands and crowd, the marked pitch,
// the two goals, the players and the ball, the scoreboard and clock, and
// the title, goal and full-time screens.
import { CROWD, HUD, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { clockText, goalMouthBottom, goalMouthTop, leader } from './world.js';
import { makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

const STAND_TOP = HUD.height + 8;
const STAND_BOTTOM = VIEW.height - 8;

/** Fixed crowd seats, so the stands do not reshuffle every frame. */
const crowdSeats = buildCrowd();

function buildCrowd() {
  const random = makeRandom(20261207);
  const seats = [];
  for (let row = 0; row < CROWD.rows; row += 1) {
    const yTop = STAND_TOP + 6 + row * 13;
    const yBottom = STAND_BOTTOM - 6 - row * 13;
    for (let x = 70; x < VIEW.width - 60; x += CROWD.dotGap) {
      seats.push({ x: x + (random() - 0.5) * 8, y: yTop, color: CROWD.palette[Math.floor(random() * CROWD.palette.length)] });
      seats.push({ x: x + (random() - 0.5) * 8, y: yBottom, color: CROWD.palette[Math.floor(random() * CROWD.palette.length)] });
    }
    for (let y = PITCH.y + 30; y < PITCH.y + PITCH.height - 20; y += CROWD.dotGap) {
      seats.push({ x: 34 + row * 13, y: y + (random() - 0.5) * 8, color: CROWD.palette[Math.floor(random() * CROWD.palette.length)] });
      seats.push({ x: VIEW.width - 34 - row * 13, y: y + (random() - 0.5) * 8, color: CROWD.palette[Math.floor(random() * CROWD.palette.length)] });
    }
  }
  return seats;
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawBackground(ctx, now, cheering) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#2b1a4d');
  sky.addColorStop(0.45, '#7a2d5e');
  sky.addColorStop(0.75, '#e2603f');
  sky.addColorStop(1, '#ffb347');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Low sun over the stands.
  const sun = ctx.createRadialGradient(1060, 92, 6, 1060, 92, 120);
  sun.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  sun.addColorStop(0.4, 'rgba(255, 190, 90, 0.55)');
  sun.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(900, 0, 380, 220);
  // Stands: a dark ring around the pitch.
  ctx.fillStyle = '#241a33';
  roundRect(ctx, 28, STAND_TOP, VIEW.width - 56, STAND_BOTTOM - STAND_TOP, 18);
  ctx.fill();
  // The crowd, bouncing while a goal is being celebrated.
  for (let i = 0; i < crowdSeats.length; i += 1) {
    const seat = crowdSeats[i];
    const bounce = cheering ? Math.abs(Math.sin(now / 130 + i * 0.7)) * 7 : Math.sin(now / 900 + i) * 1.2;
    ctx.fillStyle = seat.color;
    ctx.beginPath();
    ctx.arc(seat.x, seat.y - bounce, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  // Mowing stripes.
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#3da35d' : '#35944f';
    ctx.fillRect(x + (width / 10) * i, y, width / 10, height);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(x, y, width, height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, PITCH.centerRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const boxX = side === 0 ? x : x + width - PITCH.boxWidth;
    const boxY = y + (height - PITCH.boxHeight) / 2;
    ctx.strokeRect(boxX, boxY, PITCH.boxWidth, PITCH.boxHeight);
    const sixX = side === 0 ? x : x + width - 64;
    const sixY = y + (height - 190) / 2;
    ctx.strokeRect(sixX, sixY, 64, 190);
    ctx.beginPath();
    const arcX = side === 0 ? x + PITCH.boxWidth : x + width - PITCH.boxWidth;
    ctx.arc(arcX, y + height / 2, PITCH.arcRadius, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [y, y + height]) {
      ctx.beginPath();
      ctx.arc(side === 0 ? x : x + width, cy, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const { x, y, width, height } = PITCH;
  const top = goalMouthTop();
  const bottom = goalMouthBottom();
  for (const side of [0, 1]) {
    const gx = side === 0 ? x - PITCH.goalDepth : x + width;
    // Net.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(side === 0 ? gx : gx, top, PITCH.goalDepth, bottom - top);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1;
    for (let ny = top + 12; ny < bottom; ny += 14) {
      ctx.beginPath();
      ctx.moveTo(gx, ny);
      ctx.lineTo(gx + (side === 0 ? PITCH.goalDepth : PITCH.goalDepth), ny);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx + (side === 0 ? PITCH.goalDepth : 0), top);
    ctx.lineTo(gx + (side === 0 ? 0 : PITCH.goalDepth), top);
    ctx.lineTo(gx + (side === 0 ? 0 : PITCH.goalDepth), bottom);
    ctx.lineTo(gx + (side === 0 ? PITCH.goalDepth : 0), bottom);
    ctx.stroke();
  }
}

function drawPlayer(ctx, player, controlled, now) {
  const team = TEAMS[player.team];
  const isKeeper = player.role === 'GK';
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER.radius - 2, PLAYER.radius, PLAYER.radius * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 7 + Math.sin(now / 240) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER.radius - 16);
    ctx.lineTo(player.x - 7, player.y - PLAYER.radius - 26);
    ctx.lineTo(player.x + 7, player.y - PLAYER.radius - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit with a darker ring, number on the shirt.
  ctx.fillStyle = isKeeper ? '#f4d35e' : team.kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.kitDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = isKeeper ? '#5a4300' : '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.fx * (PLAYER.radius + 5), player.y + player.fy * (PLAYER.radius + 5));
  ctx.stroke();
  // Stamina bar over the controlled player.
  if (controlled) {
    const w = 44;
    const pct = Math.max(0, player.stamina) / 100;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    roundRect(ctx, player.x - w / 2, player.y + PLAYER.radius + 8, w, 6, 3);
    ctx.fill();
    ctx.fillStyle = pct > 0.3 ? '#7CFC9A' : '#ffb347';
    roundRect(ctx, player.x - w / 2, player.y + PLAYER.radius + 8, w * pct, 6, 3);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const lift = ball.z;
  const shadowScale = Math.max(0.45, 1 - lift / 220);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_RADIUS - 1, BALL_RADIUS * shadowScale, BALL_RADIUS * 0.38 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const drawY = ball.y - lift;
  const radius = BALL_RADIUS * (1 + Math.min(0.25, lift / 500));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius * 0.34, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2 + ball.x * 0.01;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(angle) * radius * 0.72, drawY + Math.sin(angle) * radius * 0.72, radius * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
}
const BALL_RADIUS = 9;

function drawScoreboard(ctx, world) {
  const w = 560;
  const x = (VIEW.width - w) / 2;
  ctx.fillStyle = 'rgba(20, 12, 32, 0.88)';
  roundRect(ctx, x, 8, w, 52, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, 8, w, 52, 12);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText(TEAMS[0].name.toUpperCase(), x + 190, 27);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText(TEAMS[1].name.toUpperCase(), x + w - 190, 27);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${world.score[0]}  –  ${world.score[1]}`, x + w / 2, 27);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffe08a';
  ctx.fillText(clockText(world), x + w / 2, 48);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('2:00 MATCH', x + 14, 48);
  ctx.textAlign = 'right';
  ctx.fillText(world.phase === 'over' ? 'FULL TIME' : 'SUNSET STRIKERS', x + w - 14, 48);
}

function drawCharge(ctx, world, controlled, charge) {
  if (!controlled || charge <= 0 || world.ball.owner !== controlled) return;
  const w = 90;
  const x = controlled.x - w / 2;
  const y = controlled.y - PLAYER.radius - 38;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, x, y, w, 10, 5);
  ctx.fill();
  ctx.fillStyle = charge > 0.66 ? '#ff5a3c' : '#ffd166';
  roundRect(ctx, x, y, w * charge, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHOT', controlled.x, y - 9);
}

function drawHints(ctx) {
  const text = 'WASD / arrows — move      Shift — sprint      Space (hold) — shoot      Click / X — pass      P — pause      M — mute';
  ctx.font = '13px system-ui, sans-serif';
  const width = ctx.measureText(text).width + 28;
  ctx.fillStyle = 'rgba(20, 12, 32, 0.78)';
  roundRect(ctx, (VIEW.width - width) / 2, VIEW.height - 34, width, 22, 11);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW.width / 2, VIEW.height - 22);
}

function drawBanner(ctx, title, sub, color) {
  ctx.fillStyle = 'rgba(20, 12, 32, 0.72)';
  ctx.fillRect(0, VIEW.height / 2 - 92, VIEW.width, 184);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, VIEW.height / 2 - 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(sub, VIEW.width / 2, VIEW.height / 2 + 48);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(24, 10, 38, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe08a';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('A FIVE-A-SIDE GAME AT GOLDEN HOUR', VIEW.width / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText('SUNSET STRIKERS', VIEW.width / 2, 248);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Ember Foxes  vs  Harbor Gulls', VIEW.width / 2, 316);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  const lines = [
    'You are the Foxes, in orange — the white ring marks your player.',
    'Win the ball, pick a pass, charge a shot. Two minutes, most goals wins.',
    'Sprinting drains stamina: ease off and it comes back.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 372 + i * 32));
  ctx.fillStyle = '#7CFC9A';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('Press Enter to kick off', VIEW.width / 2, 500);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · Shift sprint · Space hold to shoot · Click or X to pass', VIEW.width / 2, 544);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(24, 10, 38, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const win = leader(world);
  const title = win === 0 ? 'FOXES WIN!' : win === 1 ? 'GULLS WIN!' : 'A DRAW UNDER THE LIGHTS';
  ctx.fillStyle = win === 0 ? '#ff7a1a' : win === 1 ? '#17b6b6' : '#ffe08a';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].name}  ${world.score[0]} – ${world.score[1]}  ${TEAMS[1].name}`, VIEW.width / 2, 340);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.fillText('Full time at the sunset ground — thank you for playing.', VIEW.width / 2, 412);
  ctx.fillStyle = '#7CFC9A';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('Press Enter to play again', VIEW.width / 2, 486);
}

/** Draw one frame. `ui` carries the screen, the controlled player and fx. */
export function render(ctx, world, ui) {
  const now = ui.now ?? performance.now();
  const cheering = world.phase === 'goal' || now < (ui.cheerUntil ?? 0);
  drawBackground(ctx, now, cheering);
  drawPitch(ctx);
  drawGoals(ctx);
  for (const player of world.players) {
    drawPlayer(ctx, player, ui.controlled === player, now);
  }
  drawBall(ctx, world.ball);
  drawScoreboard(ctx, world);
  drawCharge(ctx, world, ui.controlled, ui.charge ?? 0);
  if (world.phase !== 'over' && ui.screen !== SCREEN_TITLE) drawHints(ctx);
  if (world.kickoffFlash > 0 && ui.screen === SCREEN_PLAY) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KICK OFF', VIEW.width / 2, VIEW.height / 2);
  }
  if (ui.screen === SCREEN_GOAL) {
    const scorer = TEAMS[world.lastTouch];
    drawBanner(ctx, 'GOAL!', `${scorer.name} find the net — ${world.score[0]} – ${world.score[1]}`, scorer.kit);
  }
  if (ui.screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (ui.screen === SCREEN_OVER) drawFullTime(ctx, world);
  if (ui.screen === SCREEN_PAUSED) {
    ctx.fillStyle = 'rgba(24, 10, 38, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 40);
  }
}
