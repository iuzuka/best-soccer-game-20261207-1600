// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and full time.
//
// ?seed=N fixes the crowd and the AI's choices. ?shot=kickoff|action|goal|
// fulltime|start (with &seed=N) stages that scene instead of running the
// loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_GOAL, EVENT_KICK, EVENT_PASS, EVENT_TACKLE, EVENT_WHISTLE,
  PHASE_FULL, PHASE_PAUSED, PHASE_PLAY, PHASE_TITLE,
  createMatch,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_SWITCH, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

// Test hooks for the playtest: the loop never uses them, the headless
// playtest does (force a goal, jump the clock, step the match by hand).
window.__senja = {
  match,
  forceGoal(team) {
    match.debugGoal(team);
  },
  setClock(seconds) {
    match.setClock(seconds);
  },
  step(seconds) {
    const steps = Math.max(0, Math.round(seconds / STEP));
    let events = 0;
    for (let i = 0; i < steps; i++) events |= match.step(STEP, {});
    return events;
  },
};

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function playSound(events) {
  if (events & EVENT_GOAL) {
    sound.goal();
    sound.crowdSwell();
  } else if (events & EVENT_WHISTLE) sound.whistle();
  else if (events & EVENT_TACKLE) sound.tackle();
  else if (events & EVENT_KICK) sound.kick();
  else if (events & EVENT_PASS) sound.pass();
}

function runShot(name) {
  const scene = stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match.state, scene.screen, readBest());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = PHASE_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // The match phase a pause interrupted (play, goal or half-time).
  let pausedFrom = PHASE_PLAY;

  function announce(message) {
    status.textContent = message;
  }

  function kickOff() {
    match.startMatch();
    sound.crowdStart();
    screen = PHASE_PLAY;
    announce('Playing. Senja FC versus Langit FC, two minutes.');
  }

  function endGame() {
    screen = PHASE_FULL;
    const result = `Senja FC ${match.state.score[0]} — ${match.state.score[1]} Langit FC. ${match.state.result}`;
    if (!best || best !== result) {
      best = result;
      saveBest(best);
    }
    announce(`Full time. ${result}`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const shoot = input.takeShoot();
    const move = input.moveVector();

    if (actions & ACTION_RESTART && (screen === PHASE_FULL || screen === PHASE_PAUSED || screen === PHASE_TITLE)) {
      match.reset();
      screen = PHASE_TITLE;
      announce('Senja Derby. Press Space or click to kick off.');
    } else if (actions & ACTION_CONFIRM && screen === PHASE_TITLE) {
      kickOff();
    } else if (actions & ACTION_PAUSE && screen === PHASE_PLAY) {
      screen = PHASE_PAUSED;
      pausedFrom = match.state.phase;
      match.state.phase = PHASE_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === PHASE_PAUSED) {
      screen = PHASE_PLAY;
      match.state.phase = pausedFrom;
      announce('Playing.');
    }
    // A shoot gesture on the title screen kicks off; in play it shoots.
    if (shoot && screen === PHASE_TITLE) kickOff();

    if (screen === PHASE_PLAY) {
      const control = {
        move,
        sprint: input.sprint,
        shoot: shoot ?? undefined,
        switch: Boolean(actions & ACTION_SWITCH),
      };
      while (accumulator >= STEP) {
        const events = match.step(STEP, control);
        // The shoot gesture fires once, not once per fixed step.
        control.shoot = undefined;
        control.switch = false;
        playSound(events);
        accumulator -= STEP;
        if (match.state.phase === PHASE_FULL) {
          endGame();
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(match.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === PHASE_PLAY) {
      screen = PHASE_PAUSED;
      pausedFrom = match.state.phase;
      match.state.phase = PHASE_PAUSED;
      announce('Paused.');
    }
  });

  match.reset();
  announce('Senja Derby. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
