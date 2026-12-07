# best-soccer-game-20261207-1600

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/iuzuka/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/iuzuka/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Senja Derby** — an original 5-a-side soccer game for the make.fun best-soccer-game bounty. Senja FC (red) meets Langit FC (blue) in the Derby Senja Cup: two minutes under the floodlights, one striped pitch, two goals with nets, a scoreboard and a clock — and a match that ends at the final whistle.

## How to play

- **WASD / Arrow keys** — move the gold-ringed player (your nearest Senja FC
  player to the ball; it switches automatically when possession changes).
- **SPACE or CLICK** — shoot or pass toward the cursor. A short tap near a
  team-mate is a pass; aiming far is a shot.
- **SHIFT** — sprint. It drains the stamina bar under your player; ease off
  and it comes back.
- **TAB / Q** — switch to the Senja FC player nearest the ball.
- **P** — pause. **R** — restart the match.

## What is in the game

- Top-down 2D canvas soccer: striped pitch with marked areas, centre circle,
  penalty boxes and arcs, two goals with nets and posts the ball bounces off.
- Ball physics with friction, wall and post bounces, and a spinning ball that
  reads at speed.
- Teammate and opponent AI: chasing, pressing, passing to the most open
  team-mate, shooting in range, dribbling up the open lane, and goalkeepers
  who hold their line and dive at a threatening ball.
- Tackles that win the ball back, stamina that rewards shaping a move rather
  than chasing the ball, and kick-offs that reset after every goal.
- A scoreboard (team names and score), a match clock with 1st/2nd half, a
  half-time break, goal celebrations with confetti and a roaring crowd, and a
  full-time screen with the result and the shot count.
- Sound from WebAudio oscillators and filtered noise only — whistle, boot,
  tackle, goal cheer and a crowd bed. No audio files, no network requests.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080.

## Screenshots

Deterministic scenes via `?shot=...&seed=1`: `kickoff`, `action`, `goal`,
`fulltime`, `start`. See `shots.json` for the four submitted shots.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?ref=9p6337rb&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
