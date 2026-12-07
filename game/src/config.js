// Senja Derby: the numbers every other file agrees on. The pitch, the goals,
// the two teams, the match length and the small helpers for clamping and
// measuring distance. One file, one job: constants.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HUD_H = 64;

// The pitch sits inside a darker apron that holds the crowd.
export const PITCH = { x: 48, y: 84, w: 1184, h: 600 };
export const GOAL_MOUTH = 150;
export const GOAL_DEPTH = 30;
export const MATCH_SECONDS = 120;
export const HALF_SECONDS = 60;
export const BALL_R = 9;
export const PLAYER_R = 16;
export const STEP = 1 / 60;
export const BEST_KEY = 'senja-derby-best';

// Two original clubs. Senja FC (red) attacks the right-hand goal;
// Langit FC (blue) attacks the left-hand goal.
export const TEAMS = [
  { name: 'SENJA FC', short: 'SEN', shirt: '#e63946', trim: '#ffffff', gk: '#ffb703' },
  { name: 'LANGIT FC', short: 'LAN', shirt: '#4361ee', trim: '#ffffff', gk: '#7209b7' },
];

// Formations as fractions of the pitch (fx from the team's own goal, fy from
// the top touchline). 5-a-side: one keeper, two defenders, two forwards.
export const FORMATIONS = [
  [
    { role: 'GK', num: 1, fx: 0.045, fy: 0.5 },
    { role: 'DF', num: 2, fx: 0.22, fy: 0.26 },
    { role: 'DF', num: 3, fx: 0.22, fy: 0.74 },
    { role: 'FW', num: 7, fx: 0.42, fy: 0.3 },
    { role: 'FW', num: 9, fx: 0.42, fy: 0.7 },
  ],
  [
    { role: 'GK', num: 1, fx: 0.045, fy: 0.5 },
    { role: 'DF', num: 4, fx: 0.22, fy: 0.26 },
    { role: 'DF', num: 5, fx: 0.22, fy: 0.74 },
    { role: 'FW', num: 10, fx: 0.42, fy: 0.3 },
    { role: 'FW', num: 11, fx: 0.42, fy: 0.7 },
  ],
];

// Top speed in pixels per second, by role.
export const SPEEDS = { GK: 255, DF: 215, FW: 235 };

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function pitchX(fx) {
  return PITCH.x + fx * PITCH.w;
}

export function pitchY(fy) {
  return PITCH.y + fy * PITCH.h;
}

export function pitchCenter() {
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
}

export function goalCenterY() {
  return PITCH.y + PITCH.h / 2;
}

/** The x of the goal line a team attacks: team 0 attacks right, team 1 left. */
export function attackGoalX(team) {
  return team === 0 ? PITCH.x + PITCH.w : PITCH.x;
}

/** The x of the goal line a team defends. */
export function defendGoalX(team) {
  return team === 0 ? PITCH.x : PITCH.x + PITCH.w;
}
