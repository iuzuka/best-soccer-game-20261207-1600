// The match itself: the ball's physics, the players' movement, the AI that
// chases, passes, shoots and keeps goal, goal detection, the clock and the
// phases a match passes through (kick-off, play, goal, half-time, full time).
// It knows nothing about the canvas or the keyboard: step() takes a control
// object and returns an events bitmask the loop turns into sound.
import {
  BALL_R, FORMATIONS, GOAL_DEPTH, GOAL_MOUTH, HALF_SECONDS, MATCH_SECONDS,
  PITCH, PLAYER_R, SPEEDS, TEAMS, attackGoalX, clamp, defendGoalX,
  goalCenterY, pitchCenter, pitchX, pitchY,
} from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_HALF = 'halftime';
export const PHASE_FULL = 'fulltime';
export const PHASE_PAUSED = 'paused';

export const EVENT_KICK = 1;
export const EVENT_GOAL = 2;
export const EVENT_WHISTLE = 4;
export const EVENT_TACKLE = 8;
export const EVENT_PASS = 16;

const GOAL_CY = goalCenterY();
const GOAL_TOP = GOAL_CY - GOAL_MOUTH / 2;
const GOAL_BOT = GOAL_CY + GOAL_MOUTH / 2;
const LEFT_X = PITCH.x;
const RIGHT_X = PITCH.x + PITCH.w;
const POSTS = [
  { x: LEFT_X, y: GOAL_TOP }, { x: LEFT_X, y: GOAL_BOT },
  { x: RIGHT_X, y: GOAL_TOP }, { x: RIGHT_X, y: GOAL_BOT },
];

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makePlayers() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (const slot of FORMATIONS[team]) {
      players.push({
        team, role: slot.role, num: slot.num,
        fx: slot.fx, fy: slot.fy,
        x: 0, y: 0, vx: 0, vy: 0,
        faceX: team === 0 ? 1 : -1, faceY: 0,
        stamina: 100, kickCd: 0, tackleCd: 0, speed: SPEEDS[slot.role],
      });
    }
  }
  return players;
}

export function createMatch(random) {
  const state = {
    phase: PHASE_TITLE,
    timeLeft: MATCH_SECONDS,
    half: 1,
    score: [0, 0],
    shots: [0, 0],
    ball: { x: 0, y: 0, vx: 0, vy: 0, angle: 0 },
    players: makePlayers(),
    owner: null,
    controlled: 3,
    banner: null,
    bannerT: 0,
    phaseT: 0,
    particles: [],
    crowd: 0,
    kickoffTeam: 0,
    lastGoalTeam: -1,
    result: '',
  };

  /** Put every player on its formation spot; the kick-off team's forward takes the ball. */
  function resetPositions(kickoffTeam) {
    const centre = pitchCenter();
    state.ball.x = centre.x;
    state.ball.y = centre.y;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.angle = 0;
    state.owner = null;
    for (const p of state.players) {
      let fx = p.fx;
      let fy = p.fy;
      if (p.team === 1) fx = 1 - fx;
      // The kick-off forward stands beside the ball; the other forward drops back.
      if (p.team === kickoffTeam && p.role === 'FW' && p.num === (kickoffTeam === 0 ? 7 : 10)) {
        fx = kickoffTeam === 0 ? 0.485 : 0.515;
        fy = 0.5;
      }
      if (p.team === kickoffTeam && p.role === 'FW' && p.num === (kickoffTeam === 0 ? 9 : 11)) {
        fy = 0.66;
      }
      p.x = pitchX(fx);
      p.y = pitchY(fy);
      p.vx = 0;
      p.vy = 0;
      p.faceX = p.team === 0 ? 1 : -1;
      p.faceY = 0;
      p.stamina = 100;
      p.kickCd = 0;
      p.tackleCd = 0;
    }
    const forward = state.players.find(
      (p) => p.team === kickoffTeam && p.role === 'FW' && p.num === (kickoffTeam === 0 ? 7 : 10),
    );
    state.owner = forward ?? null;
    state.controlled = kickoffTeam === 0
      ? state.players.indexOf(forward)
      : nearestHomeToBall();
  }

  function nearestHomeToBall() {
    let best = 3;
    let bestD = Infinity;
    state.players.forEach((p, i) => {
      if (p.team !== 0) return;
      const d = distance(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  function nearestTeammateToBall(team) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== team || p.role === 'GK') continue;
      const d = distance(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function spawnConfetti(x, y) {
    const colours = ['#ffd60a', '#ffffff', '#e63946', '#4361ee', '#06d6a0'];
    for (let i = 0; i < 130; i++) {
      state.particles.push({
        x, y,
        vx: random.range(-260, 260),
        vy: random.range(-420, -60),
        life: random.range(0.9, 1.9),
        colour: colours[random.int(0, colours.length - 1)],
        size: random.range(3, 7),
      });
    }
  }

  function goalScored(team) {
    state.score[team] += 1;
    state.lastGoalTeam = team;
    state.banner = { text: 'GOOOL!', sub: `${TEAMS[team].name} scores!` };
    state.bannerT = 2.6;
    state.phase = PHASE_GOAL;
    state.phaseT = 2.8;
    state.crowd = 1;
    const gx = team === 0 ? RIGHT_X - 8 : LEFT_X + 8;
    spawnConfetti(gx, GOAL_CY);
    state.ball.vx *= 0.15;
    state.ball.vy *= 0.15;
    state.owner = null;
  }

  function kickBall(player, targetX, targetY, power) {
    const dx = targetX - state.ball.x;
    const dy = targetY - state.ball.y;
    const length = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / length) * power;
    state.ball.vy = (dy / length) * power;
    state.ball.x = player.x + (dx / length) * (PLAYER_R + BALL_R + 2);
    state.ball.y = player.y + (dy / length) * (PLAYER_R + BALL_R + 2);
    player.faceX = dx / length;
    player.faceY = dy / length;
    player.kickCd = 0.35;
    state.owner = null;
  }

  /** Steer a player toward a point at up to `speed`, with a little easing. */
  function moveToward(player, targetX, targetY, speed, dt, sprinting) {
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const length = Math.hypot(dx, dy);
    const top = speed * (sprinting ? 1.5 : 1) * (state.owner === player ? 0.88 : 1);
    if (length < 4) {
      player.vx *= 0.8;
      player.vy *= 0.8;
    } else {
      player.vx = (dx / length) * top;
      player.vy = (dy / length) * top;
      player.faceX = dx / length;
      player.faceY = dy / length;
    }
    player.x = clamp(player.x + player.vx * dt, PITCH.x + PLAYER_R * 0.5, RIGHT_X - PLAYER_R * 0.5);
    player.y = clamp(player.y + player.vy * dt, PITCH.y + PLAYER_R * 0.5, PITCH.y + PITCH.h - PLAYER_R * 0.5);
  }

  /** The AI for one outfield player that has the ball: shoot, pass or dribble. */
  function aiWithBall(player, dt) {
    const goalX = attackGoalX(player.team);
    const goalD = distance(player.x, player.y, goalX, GOAL_CY);
    const pressure = nearestOpponent(player);
    // In range: shoot at a corner.
    if (goalD < 340) {
      const cornerY = GOAL_CY + random.range(-58, 58);
      state.shots[player.team] += 1;
      kickBall(player, goalX, cornerY, 830);
      return EVENT_KICK;
    }
    // Under pressure: pass to the most open team-mate.
    if (pressure < 75) {
      const mate = mostOpenTeammate(player);
      if (mate) {
        const d = distance(player.x, player.y, mate.x, mate.y);
        kickBall(player, mate.x, mate.y, 420 + d * 0.35);
        return EVENT_KICK | EVENT_PASS;
      }
    }
    // Otherwise dribble upfield toward the open lane.
    const laneY = clamp(player.y + (player.y < GOAL_CY ? -60 : 60), PITCH.y + 40, PITCH.y + PITCH.h - 40);
    moveToward(player, player.x + (player.team === 0 ? 220 : -220), laneY, player.speed * 0.92, dt, false);
    return 0;
  }

  function nearestOpponent(player) {
    let best = Infinity;
    for (const other of state.players) {
      if (other.team === player.team) continue;
      best = Math.min(best, distance(player.x, player.y, other.x, other.y));
    }
    return best;
  }

  function mostOpenTeammate(player) {
    let best = null;
    let bestScore = 105;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate === player || mate.role === 'GK') continue;
      const d = distance(player.x, player.y, mate.x, mate.y);
      if (d < 110 || d > 560) continue;
      let openness = Infinity;
      for (const opp of state.players) {
        if (opp.team === player.team) continue;
        openness = Math.min(openness, distance(mate.x, mate.y, opp.x, opp.y));
      }
      // Prefer a team-mate upfield and open.
      const upfield = player.team === 0 ? mate.x - player.x : player.x - mate.x;
      const score = openness + upfield * 0.4;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  /** The AI for a player without the ball: chase, press, hold shape or keep goal. */
  function aiWithoutBall(player, dt) {
    const ball = state.ball;
    const ballTeam = state.owner ? state.owner.team : -1;
    if (player.role === 'GK') {
      const goalX = defendGoalX(player.team);
      const guardX = player.team === 0 ? goalX + 26 : goalX - 26;
      const ballThreat = distance(ball.x, ball.y, goalX, GOAL_CY) < 190
        && (player.team === 0 ? ball.vx < -40 : ball.vx > 40);
      if (ballThreat || distance(ball.x, ball.y, player.x, player.y) < 130) {
        // Dive: sprint at the ball to smother or clear it.
        moveToward(player, ball.x + ball.vx * 0.12, ball.y + ball.vy * 0.12, 300, dt, true);
      } else {
        const guardY = GOAL_CY + (ball.y - GOAL_CY) * 0.55;
        moveToward(player, guardX, clamp(guardY, GOAL_TOP + 8, GOAL_BOT - 8), player.speed, dt, false);
      }
      return;
    }
    const chaser = nearestTeammateToBall(player.team);
    if (ballTeam !== player.team && chaser === player) {
      // The nearest outfield player chases the ball (or its path).
      moveToward(player, ball.x + ball.vx * 0.15, ball.y + ball.vy * 0.15, player.speed, dt, true);
      return;
    }
    if (ballTeam !== player.team && chaser && distance(player.x, player.y, ball.x, ball.y) < 260) {
      // The second-nearest presses halfway to cut the pass.
      moveToward(player, (player.x + ball.x) / 2, (player.y + ball.y) / 2, player.speed * 0.9, dt, false);
      return;
    }
    // Otherwise hold the shape, shifted toward the ball.
    let fx = player.fx;
    if (player.team === 1) fx = 1 - fx;
    const homeX = pitchX(fx);
    const homeY = pitchY(player.fy);
    moveToward(
      player,
      homeX + (ball.x - homeX) * 0.22,
      homeY + (ball.y - homeY) * 0.22,
      player.speed * 0.95, dt, false,
    );
  }

  function separatePlayers() {
    const list = state.players;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER_R * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function updateBall(dt) {
    const ball = state.ball;
    if (state.owner) {
      const owner = state.owner;
      ball.x = owner.x + owner.faceX * (PLAYER_R + BALL_R - 2);
      ball.y = owner.y + owner.faceY * (PLAYER_R + BALL_R - 2);
      ball.vx = 0;
      ball.vy = 0;
      return 0;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const friction = Math.exp(-1.35 * dt);
    ball.vx *= friction;
    ball.vy *= friction;
    if (Math.hypot(ball.vx, ball.vy) < 8) {
      ball.vx = 0;
      ball.vy = 0;
    }
    ball.angle += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

    // Top and bottom touchlines.
    if (ball.y < PITCH.y + BALL_R) {
      ball.y = PITCH.y + BALL_R;
      ball.vy = Math.abs(ball.vy) * 0.6;
    }
    if (ball.y > PITCH.y + PITCH.h - BALL_R) {
      ball.y = PITCH.y + PITCH.h - BALL_R;
      ball.vy = -Math.abs(ball.vy) * 0.6;
    }
    // Goal lines: inside the mouth it is a goal, outside it the wall bounces.
    if (ball.x - BALL_R < LEFT_X) {
      if (ball.y > GOAL_TOP && ball.y < GOAL_BOT) {
        goalScored(1);
        return EVENT_GOAL;
      }
      ball.x = LEFT_X + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.6;
    }
    if (ball.x + BALL_R > RIGHT_X) {
      if (ball.y > GOAL_TOP && ball.y < GOAL_BOT) {
        goalScored(0);
        return EVENT_GOAL;
      }
      ball.x = RIGHT_X - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.6;
    }
    // The posts: small circles the ball bounces off.
    for (const post of POSTS) {
      const dx = ball.x - post.x;
      const dy = ball.y - post.y;
      const d = Math.hypot(dx, dy);
      const min = BALL_R + 5;
      if (d > 0.01 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = post.x + nx * min;
        ball.y = post.y + ny * min;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.7;
          ball.vy *= 0.7;
        }
      }
    }
    // Capture or deflection by the nearest player.
    const speed = Math.hypot(ball.vx, ball.vy);
    for (const p of state.players) {
      if (p.kickCd > 0) continue;
      const d = distance(ball.x, ball.y, p.x, p.y);
      if (d >= PLAYER_R + BALL_R + 2) continue;
      if (speed > 300) {
        // A hard ball deflects off the body; a keeper smothers it harder.
        const nx = (ball.x - p.x) / (d || 1);
        const ny = (ball.y - p.y) / (d || 1);
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
        }
        ball.vx *= p.role === 'GK' ? 0.45 : 0.6;
        ball.vy *= p.role === 'GK' ? 0.45 : 0.6;
        ball.x = p.x + nx * (PLAYER_R + BALL_R + 3);
        ball.y = p.y + ny * (PLAYER_R + BALL_R + 3);
        p.kickCd = 0.2;
      } else {
        state.owner = p;
        ball.vx = 0;
        ball.vy = 0;
        if (p.team === 1) state.controlled = nearestHomeToBall();
      }
      break;
    }
    return 0;
  }

  function updateTackles() {
    if (!state.owner) return 0;
    const owner = state.owner;
    for (const opp of state.players) {
      if (opp.team === owner.team || opp.tackleCd > 0) continue;
      if (distance(opp.x, opp.y, owner.x, owner.y) < 20) {
        opp.tackleCd = 1.0;
        state.owner = null;
        state.ball.vx = (state.ball.x - opp.x) * 9;
        state.ball.vy = (state.ball.y - opp.y) * 9;
        if (owner.team === 1) state.controlled = nearestHomeToBall();
        return EVENT_TACKLE;
      }
    }
    return 0;
  }

  function resultText() {
    const [home, away] = state.score;
    if (home > away) return `${TEAMS[0].name} wins the derby!`;
    if (away > home) return `${TEAMS[1].name} wins the derby!`;
    return 'Honours even — a derby draw.';
  }

  return {
    state,

    reset() {
      state.phase = PHASE_TITLE;
      state.timeLeft = MATCH_SECONDS;
      state.half = 1;
      state.score = [0, 0];
      state.shots = [0, 0];
      state.banner = null;
      state.bannerT = 0;
      state.phaseT = 0;
      state.particles = [];
      state.crowd = 0;
      state.lastGoalTeam = -1;
      state.result = '';
      state.kickoffTeam = 0;
      resetPositions(0);
    },

    startMatch() {
      this.reset();
      state.phase = PHASE_PLAY;
      state.banner = { text: 'KICK OFF', sub: 'Senja FC vs Langit FC' };
      state.bannerT = 1.6;
    },

    resultText,

    /** For the playtest: put the ball over the line and score for `team`. */
    debugGoal(team) {
      state.ball.x = team === 0 ? RIGHT_X + 4 : LEFT_X - 4;
      state.ball.y = GOAL_CY;
      state.ball.vx = 0;
      state.ball.vy = 0;
      goalScored(team);
    },

    /** For the playtest: jump the clock. */
    setClock(seconds) {
      state.timeLeft = seconds;
    },

    /** Switch the controlled player to the Senja FC player nearest the ball. */
    switchControlled() {
      state.controlled = nearestHomeToBall();
    },

    step(dt, control = {}) {
      let events = 0;
      state.bannerT = Math.max(0, state.bannerT - dt);
      if (state.bannerT === 0) state.banner = null;
      state.crowd = Math.max(0, state.crowd - dt * 0.25);

      // Confetti falls and fades in every phase.
      for (const particle of state.particles) {
        particle.vy += 500 * dt;
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.life -= dt;
      }
      state.particles = state.particles.filter((p) => p.life > 0 && p.y < 730);

      if (state.phase === PHASE_GOAL) {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          state.kickoffTeam = 1 - state.lastGoalTeam;
          resetPositions(state.kickoffTeam);
          state.phase = PHASE_PLAY;
        }
        return events;
      }
      if (state.phase === PHASE_HALF) {
        state.phaseT -= dt;
        if (state.phaseT <= 0) state.phase = PHASE_PLAY;
        return events;
      }
      if (state.phase !== PHASE_PLAY) return events;

      state.timeLeft -= dt;
      if (state.timeLeft <= HALF_SECONDS && state.half === 1) {
        state.half = 2;
        state.phase = PHASE_HALF;
        state.phaseT = 2.6;
        state.banner = { text: 'HALF TIME', sub: `${TEAMS[0].short} ${state.score[0]} — ${state.score[1]} ${TEAMS[1].short}` };
        state.bannerT = 2.6;
        return events | EVENT_WHISTLE;
      }
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.phase = PHASE_FULL;
        state.result = resultText();
        state.banner = null;
        return events | EVENT_WHISTLE;
      }

      // Timers on every player.
      for (const p of state.players) {
        p.kickCd = Math.max(0, p.kickCd - dt);
        p.tackleCd = Math.max(0, p.tackleCd - dt);
      }

      // The controlled player: keyboard movement, sprint and stamina.
      const controlled = state.players[state.controlled];
      const move = control.move ?? { x: 0, y: 0 };
      const moving = Math.hypot(move.x, move.y) > 0.01;
      const sprinting = Boolean(control.sprint) && controlled.stamina > 0 && moving;
      if (sprinting) controlled.stamina = Math.max(0, controlled.stamina - 28 * dt);
      else controlled.stamina = Math.min(100, controlled.stamina + 14 * dt);
      moveToward(controlled, controlled.x + move.x * 100, controlled.y + move.y * 100, controlled.speed, dt, sprinting);
      if (control.shoot && state.owner === controlled) {
        const target = control.shoot;
        const d = distance(controlled.x, controlled.y, target.x, target.y);
        const power = d < 300 ? 430 + d * 0.35 : 820;
        if (power > 600) state.shots[0] += 1;
        kickBall(controlled, target.x, target.y, power);
        events |= EVENT_KICK | (power <= 600 ? EVENT_PASS : 0);
      }
      if (control.switch) {
        state.controlled = nearestHomeToBall();
      }

      // Everyone else plays their AI.
      for (let i = 0; i < state.players.length; i++) {
        if (i === state.controlled) continue;
        const p = state.players[i];
        if (state.owner === p) events |= aiWithBall(p, dt);
        else aiWithoutBall(p, dt);
      }
      // The controlled player with the ball still needs the AI's decisions off.
      separatePlayers();
      events |= updateTackles();
      events |= updateBall(dt);
      return events;
    },
  };
}
