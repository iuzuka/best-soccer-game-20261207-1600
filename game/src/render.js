// The renderer only: it paints the match state onto the canvas — the
// floodlit pitch and its markings, the two goals with nets, the players in
// their kits, the ball, the scoreboard and clock, and the title, pause,
// goal, half-time and full-time overlays. It never changes the state.
import {
  BALL_R, GOAL_DEPTH, GOAL_MOUTH, PITCH, PLAYER_R, TEAMS, VIEW_H, VIEW_W,
  clamp, goalCenterY,
} from './config.js';
import { createRandom } from './random.js';

const GOAL_CY = goalCenterY();
const GOAL_TOP = GOAL_CY - GOAL_MOUTH / 2;
const GOAL_BOT = GOAL_CY + GOAL_MOUTH / 2;
const LEFT_X = PITCH.x;
const RIGHT_X = PITCH.x + PITCH.w;

const CROWD_COLOURS = ['#f4d35e', '#ffffff', '#ee964b', '#f95738', '#8ecae6', '#ff8fa3', '#90be6d'];

/** Format seconds left as M:SS. */
export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const random = createRandom(20261207);
  const crowd = [];
  // The crowd lives on the apron around the pitch, not on the grass.
  for (let i = 0; i < 620; i++) {
    let x;
    let y;
    const edge = random.next();
    if (edge < 0.35) {
      x = random.range(4, VIEW_W - 4);
      y = random.range(66, PITCH.y - 6);
    } else if (edge < 0.55) {
      x = random.range(4, PITCH.x - 8);
      y = random.range(PITCH.y, PITCH.y + PITCH.h);
    } else if (edge < 0.75) {
      x = random.range(RIGHT_X + 8, VIEW_W - 4);
      y = random.range(PITCH.y, PITCH.y + PITCH.h);
    } else {
      x = random.range(4, VIEW_W - 4);
      y = random.range(PITCH.y + PITCH.h + 6, VIEW_H - 4);
    }
    crowd.push({
      x, y,
      colour: CROWD_COLOURS[random.int(0, CROWD_COLOURS.length - 1)],
      phase: random.range(0, Math.PI * 2),
      size: random.range(1.8, 3.1),
    });
  }
  const trail = [];

  function drawCrowd(time, excite) {
    for (const dot of crowd) {
      const bounce = excite > 0 ? Math.abs(Math.sin(time * 6 + dot.phase)) * 7 * excite : 0;
      ctx.fillStyle = dot.colour;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - bounce, dot.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloodlights() {
    const corners = [
      [30, 30], [VIEW_W - 30, 30], [30, VIEW_H - 30], [VIEW_W - 30, VIEW_H - 30],
    ];
    for (const [x, y] of corners) {
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 130);
      glow.addColorStop(0, 'rgba(255, 246, 200, 0.28)');
      glow.addColorStop(1, 'rgba(255, 246, 200, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 130, y - 130, 260, 260);
    }
  }

  function drawPitch() {
    // Mowing stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#35a457' : '#2f9a4e';
      ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 3;
    // Boundary.
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, GOAL_CY, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, GOAL_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, goal areas and spots, both ends.
    for (const side of [0, 1]) {
      const boxX = side === 0 ? PITCH.x : RIGHT_X - 168;
      const areaX = side === 0 ? PITCH.x : RIGHT_X - 68;
      const spotX = side === 0 ? PITCH.x + 118 : RIGHT_X - 118;
      ctx.strokeRect(boxX, GOAL_CY - 158, 168, 316);
      ctx.strokeRect(areaX, GOAL_CY - 92, 68, 184);
      ctx.beginPath();
      ctx.arc(spotX, GOAL_CY, 4, 0, Math.PI * 2);
      ctx.fill();
      // Penalty arc.
      ctx.beginPath();
      ctx.arc(spotX, GOAL_CY, 62, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, start] of [
      [PITCH.x, PITCH.y, 0], [RIGHT_X, PITCH.y, Math.PI / 2],
      [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2], [RIGHT_X, PITCH.y + PITCH.h, Math.PI],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 20, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoal(side) {
    // side 0: left goal opens left, side 1: right goal opens right.
    const gx = side === 0 ? LEFT_X : RIGHT_X;
    const dir = side === 0 ? -1 : 1;
    const x0 = dir === -1 ? gx - GOAL_DEPTH : gx;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(x0, GOAL_TOP, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const y = GOAL_TOP + (i * GOAL_MOUTH) / 5;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + GOAL_DEPTH, y);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const x = x0 + (i * GOAL_DEPTH) / 3;
      ctx.beginPath();
      ctx.moveTo(x, GOAL_TOP);
      ctx.lineTo(x, GOAL_BOT);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx, GOAL_TOP, 5, 0, Math.PI * 2);
    ctx.arc(gx, GOAL_BOT, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(gx - 2, GOAL_TOP, 4, GOAL_MOUTH);
  }

  function drawPlayer(player, isControlled, time) {
    const team = TEAMS[player.team];
    const shirt = player.role === 'GK' ? team.gk : team.shirt;
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + PLAYER_R * 0.8, PLAYER_R * 0.95, PLAYER_R * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player: a gold ring and a YOU tag.
    if (isControlled) {
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_R + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd60a';
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOU', player.x, player.y - PLAYER_R - 12);
    }
    // Body.
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.faceX * (PLAYER_R - 3), player.y + player.faceY * (PLAYER_R - 3));
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.num), player.x, player.y + 0.5);
    // Stamina bar under the controlled player.
    if (isControlled) {
      const width = 40;
      const ratio = clamp(player.stamina / 100, 0, 1);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(player.x - width / 2, player.y + PLAYER_R + 5, width, 5);
      ctx.fillStyle = ratio > 0.4 ? '#06d6a0' : '#ffb703';
      ctx.fillRect(player.x - width / 2, player.y + PLAYER_R + 5, width * ratio, 5);
    }
    ctx.textBaseline = 'alphabetic';
  }

  function drawBall(ball, time) {
    // Trail.
    trail.push({ x: ball.x, y: ball.y });
    if (trail.length > 12) trail.shift();
    for (let i = 0; i < trail.length; i++) {
      const point = trail[i];
      ctx.fillStyle = `rgba(255, 255, 255, ${(i / trail.length) * 0.25})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y, BALL_R * (0.4 + (i / trail.length) * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL_R * 0.9, BALL_R, BALL_R * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Spinning patches so the ball reads at speed.
    ctx.fillStyle = '#111111';
    for (let i = 0; i < 5; i++) {
      const angle = ball.angle + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(angle) * 5, ball.y + Math.sin(angle) * 5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawConfetti(particles) {
    for (const p of particles) {
      ctx.fillStyle = p.colour;
      ctx.globalAlpha = clamp(p.life, 0, 1);
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.7);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state, time) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, VIEW_W, 64);
    ctx.fillStyle = '#ffd60a';
    ctx.fillRect(0, 64, VIEW_W, 3);
    // Competition label.
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DERBY SENJA CUP', 20, 26);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px Arial, sans-serif';
    ctx.fillText('5-a-side · under the lights', 20, 46);
    // Scoreboard pill.
    const pillW = 430;
    const pillX = (VIEW_W - pillW) / 2;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(pillX, 10, pillW, 44, 8);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillStyle = '#f87171';
    ctx.fillText('SENJA FC', pillX + 82, 39);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillText(`${state.score[0]} — ${state.score[1]}`, pillX + pillW / 2, 40);
    ctx.fillStyle = '#60a5fa';
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillText('LANGIT FC', pillX + pillW - 82, 39);
    // Clock and half.
    const clock = state.phase === 'fulltime' ? 'FT' : formatClock(state.timeLeft);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(clock, VIEW_W - 20, 32);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px Arial, sans-serif';
    const half = state.phase === 'fulltime' ? 'FULL TIME' : state.half === 1 ? '1ST HALF' : '2ND HALF';
    ctx.fillText(half, VIEW_W - 20, 50);
    ctx.textAlign = 'left';
  }

  function drawBanner(banner, bannerT, time) {
    if (!banner) return;
    const pop = 1 + Math.max(0, bannerT - 2.2) * 0.25;
    ctx.save();
    ctx.translate(VIEW_W / 2, 300);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.font = '900 84px Arial, sans-serif';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillText(banner.text, 5, 6);
    ctx.fillStyle = '#ffd60a';
    ctx.fillText(banner.text, 0, 0);
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(banner.sub, 0, 44);
    ctx.restore();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6, 20, 12, 0.72)';
    ctx.fillRect(0, 64, VIEW_W, VIEW_H - 64);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd60a';
    ctx.font = '900 92px Arial, sans-serif';
    ctx.fillText('SENJA DERBY', VIEW_W / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText('Derby Senja Cup — 5-a-side under the lights', VIEW_W / 2, 296);
    // The two clubs.
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillStyle = '#f87171';
    ctx.fillText('SENJA FC', VIEW_W / 2 - 170, 350);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('vs', VIEW_W / 2, 350);
    ctx.fillStyle = '#60a5fa';
    ctx.fillText('LANGIT FC', VIEW_W / 2 + 170, 350);
    // Controls.
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - 330, 390, 660, 150, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '17px Arial, sans-serif';
    const lines = [
      'WASD / Arrows — move the gold-ringed player',
      'SPACE or CLICK — shoot or pass toward the cursor',
      'SHIFT — sprint (drains stamina) · TAB — switch player',
      'P — pause · R — restart the match',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 422 + i * 28));
    const blink = Math.floor(Date.now() / 500) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffd60a';
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.fillText('PRESS SPACE OR CLICK TO KICK OFF', VIEW_W / 2, 600);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px Arial, sans-serif';
    ctx.fillText('Two minutes, two goals, one derby. First to the final whistle wins.', VIEW_W / 2, 648);
    if (best) {
      ctx.fillText(`Best result so far: ${best}`, VIEW_W / 2, 676);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6, 20, 12, 0.7)';
    ctx.fillRect(0, 64, VIEW_W, VIEW_H - 64);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 64px Arial, sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, 330);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('P to resume · R to restart the match', VIEW_W / 2, 380);
  }

  function drawFullTime(state, best) {
    ctx.fillStyle = 'rgba(6, 20, 12, 0.78)';
    ctx.fillRect(0, 64, VIEW_W, VIEW_H - 64);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd60a';
    ctx.font = '900 72px Arial, sans-serif';
    ctx.fillText('FULL TIME', VIEW_W / 2, 280);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px Arial, sans-serif';
    ctx.fillText(`SENJA FC  ${state.score[0]} — ${state.score[1]}  LANGIT FC`, VIEW_W / 2, 360);
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(state.result, VIEW_W / 2, 414);
    ctx.font = '18px Arial, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`Shots: Senja ${state.shots[0]} · Langit ${state.shots[1]}`, VIEW_W / 2, 452);
    const blink = Math.floor(Date.now() / 500) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffd60a';
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.fillText('PRESS R TO PLAY AGAIN', VIEW_W / 2, 530);
    }
    if (best) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px Arial, sans-serif';
      ctx.fillText(`Best result so far: ${best}`, VIEW_W / 2, 570);
    }
  }

  return {
    draw(state, screen, best) {
      const time = performance.now() / 1000;
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#0d2818';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      drawCrowd(time, state.crowd);
      drawFloodlights();
      drawPitch();
      drawGoal(0);
      drawGoal(1);
      // Players in depth order.
      const order = state.players.map((p, i) => ({ p, i })).sort((a, b) => a.p.y - b.p.y);
      for (const { p, i } of order) {
        drawPlayer(p, i === state.controlled && screen === 'play', time);
      }
      drawBall(state.ball, time);
      drawConfetti(state.particles);
      drawHud(state, time);
      drawBanner(state.banner, state.bannerT, time);
      if (screen === 'title') drawTitle(state, best);
      else if (screen === 'paused') drawPaused();
      else if (screen === 'fulltime') drawFullTime(state, best);
    },
  };
}
