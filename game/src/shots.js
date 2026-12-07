// The screenshot scenes behind ?shot=kickoff|action|goal|fulltime. Each one
// stages a real state of the match — the same calls a player makes, in the
// same order — then freezes time, so the frame is what a short match really
// looks like and the same seed always gives the same frame.
import { PHASE_FULL } from './world.js';

/**
 * Set the match to the named scene and return the screen to draw over it.
 * kickoff: the opening formation, 2:00 on the clock. action: mid-play, the
 * ball racing toward the Langit goal with the keeper diving. goal: the ball
 * in the net, the GOOOL! banner up and the score 1-0. fulltime: the final
 * whistle and the result panel.
 */
export function stageShot(name, match) {
  const state = match.state;
  if (name === 'kickoff') {
    match.startMatch();
    state.banner = null;
    state.bannerT = 0;
    return { screen: 'play' };
  }
  if (name === 'action') {
    match.startMatch();
    state.banner = null;
    state.bannerT = 0;
    state.timeLeft = 83;
    state.half = 2;
    state.score = [1, 0];
    state.shots = [3, 2];
    state.crowd = 0.5;
    const byIndex = (i) => state.players[i];
    // Senja FC (home, indices 0-4) pressing the Langit goal on the right.
    const put = (i, x, y, faceX = 1, faceY = 0) => {
      const p = byIndex(i);
      p.x = x;
      p.y = y;
      p.faceX = faceX;
      p.faceY = faceY;
    };
    put(0, 118, 384, 1, 0); // Senja keeper on his line
    put(1, 690, 250, 1, 0);
    put(2, 705, 505, 1, 0);
    put(3, 872, 296, 1, -0.2); // Senja forward 7, supporting run
    put(4, 988, 362, 1, -0.1); // Senja forward 9, on the ball's tail
    put(5, 1186, 378, -1, 0.2); // Langit keeper diving out
    put(6, 1078, 296, -1, 0.3);
    put(7, 1104, 462, -1, -0.2);
    put(8, 826, 424, -1, 0.2);
    put(9, 758, 282, -1, -0.1);
    state.ball.x = 1052;
    state.ball.y = 348;
    state.ball.vx = 540;
    state.ball.vy = -46;
    state.ball.angle = 1.2;
    state.owner = null;
    state.controlled = 4;
    state.players[4].stamina = 62;
    return { screen: 'play' };
  }
  if (name === 'goal') {
    match.startMatch();
    state.timeLeft = 91;
    state.half = 2;
    state.score = [1, 0];
    state.shots = [4, 2];
    match.debugGoal(0);
    // The ball rests in the net after the goal.
    state.ball.x = 1236;
    state.ball.y = 384;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.players[4].x = 1120;
    state.players[4].y = 360;
    state.players[3].x = 1010;
    state.players[3].y = 430;
    state.controlled = 4;
    return { screen: 'play' };
  }
  if (name === 'fulltime') {
    match.startMatch();
    state.banner = null;
    state.bannerT = 0;
    state.timeLeft = 0;
    state.half = 2;
    state.score = [2, 1];
    state.shots = [9, 6];
    state.phase = PHASE_FULL;
    state.result = match.resultText();
    return { screen: 'fulltime' };
  }
  // start (and any other name): the title over the untouched pitch.
  match.reset();
  return { screen: 'title' };
}
