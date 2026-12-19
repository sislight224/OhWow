// Solvability check: a bot plays each level many times by turning the globe at random,
// and reports which stars and exits it reached and how often it won.
// It plays with endless lives and no time limit, so it can show every part is reachable;
// "fair" counts the wins a player would have got, within 3 lives and the level's time limit.
//
// Usage: npm run check:levels -- [levels] [runs] [seconds] [speed]
//   levels   comma-separated indexes, or "all" (default all)
//   runs     attempts per level (default 20)
//   seconds  time limit per attempt (default 120)
//   speed    turning speed factor; lower plays more carefully (default 1)

import { createSim, LIVES } from '../src/core/sim';
import type { DeathCause } from '../src/core/types';
import { LEVELS } from '../src/levels';

const [levelArg = 'all', runsArg = '20', secsArg = '120', speedArg = '1'] = process.argv.slice(2);
const only = levelArg === 'all' ? null : levelArg.split(',').map(Number);
const RUNS = Number(runsArg), SECS = Number(secsArg), SPEED = Number(speedArg);
const DT = 1 / 60;
const OMEGAS = [-2.4, -1.2, -0.5, 0, 0, 0.5, 1.2, 2.4];

let failed = false;
LEVELS.forEach((level, li) => {
  if (only && !only.includes(li)) return;
  const probe = createSim();
  probe.load(level, 1);
  const starHits: number[] = probe.S.stars.map(() => 0);
  let exitHits = 0, wins = 0, fair = 0, pops = 0;
  const causes: Record<DeathCause, number> = { holly: 0, smash: 0, frozen: 0, time: 0 };
  const times: number[] = [];
  for (let run = 0; run < RUNS; run++) {
    const sim = createSim((e) => { if (e.type === 'die') causes[e.cause]++; });
    sim.load(level, li + 1);
    const S = sim.S;
    S.lives = Infinity; S.limit = 0;
    let omega = 0, segT = 0, exitSeen = false;
    const seen = new Set<number>();
    for (let f = 0; f < SECS * 60; f++) {
      segT -= DT;
      if (segT <= 0) {
        omega = OMEGAS[Math.floor(Math.random() * OMEGAS.length)]! * SPEED;
        segT = 0.2 + Math.random() * 2.2;
        if (Math.random() < 0.12) sim.shake();
      }
      S.theta += omega * DT;
      sim.step(DT);
      S.stars.forEach((s, i) => { if (s.taken) seen.add(i); });
      if (S.exit && S.ball.alive && Math.hypot(S.exit.x - S.ball.x, S.exit.y - S.ball.y) < 7) exitSeen = true;
      if (S.status === 'won') {
        wins++; times.push(Math.round(S.time));
        if (S.pops < LIVES && S.time <= (level.limit ?? Infinity)) fair++;
        break;
      }
    }
    seen.forEach((i) => starHits[i]!++);
    if (exitSeen) exitHits++;
    pops += S.pops;
  }
  const unreached = starHits.filter((h) => h === 0).length + (exitHits === 0 ? 1 : 0);
  if (unreached) failed = true;
  console.log(
    `${String(li + 1).padStart(2)} ${level.name.padEnd(17)} stars ${starHits.join('/')} of ${RUNS} | exit ${exitHits} | ` +
    `wins ${wins} fair ${fair} | pops/run ${(pops / RUNS).toFixed(1)} (h${causes.holly} s${causes.smash} f${causes.frozen})${times.length ? ` | median win ${times.sort((a, b) => a - b)[times.length >> 1]}s` : ''}` +
    (unreached ? '  << something never reached' : ''),
  );
});
if (failed) process.exitCode = 1;
