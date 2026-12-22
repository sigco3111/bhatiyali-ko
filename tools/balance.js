// Plays every level with no input and with the bot, and prints the results.
import { LEVELS } from '../src/levels.js';
import { Sim } from '../src/sim.js';
import { Bot } from '../src/bot.js';

const play = (level, seed, useBot, limit = 420) => {
  const sim = new Sim(level, seed), bot = useBot && new Bot(sim);
  while (sim.status === 'play' && sim.time < limit) { if (bot) bot.step(); sim.step(); }
  return sim;
};
const only = process.argv[2]; // optional level number
for (const level of only ? [LEVELS[only - 1]] : LEVELS) {
  const idle = play(level, 1, false);
  const runs = [1, 2, 3, 4].map((s) => play(level, s, true));
  console.log(level.name.padEnd(16), 'idle', idle.status, idle.delivered, '| bot',
    runs.map((r) => `${r.status[0]}${r.delivered}/${r.lost}@${r.time.toFixed(0)}L${r.lotuses.length}`).join(' '));
}
