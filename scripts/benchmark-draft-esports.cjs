const assert = require("node:assert/strict");
const build = require("../app/draft/esports-evidence.js");
const { archive } = require("../app/draft/esports-games.json");

const ordered = [...archive].reverse();
const cutoff = ordered[Math.floor(ordered.length * .75)].date;
const training = ordered.filter(game => game.date < cutoff);
const holdout = ordered.filter(game => game.date >= cutoff);
assert.ok(training.length && holdout.length);
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
function evaluate(history) {
  const index = build(history);
  const errors = [[], []];
  let affected = 0;
  for (const game of holdout) {
    const scores = game.picks.map(allies => mean(allies.map(id => {
      const { wins, rows } = index.record(id);
      return (wins + 6) / (rows.length + 12);
    })));
    const adjustments = game.picks.map((allies, side) => mean(allies.map(id => index.adjustment([
      ...allies.filter(other => other !== id).map(other => index.record(id, "with", other)),
      ...game.picks[1 - side].map(other => index.record(id, "against", other)),
    ]))));
    const baseline = .5 + (scores[0] - scores[1]) / 2;
    const withPairs = Math.max(.01, Math.min(.99, baseline + (adjustments[0] - adjustments[1]) / 10));
    if (baseline !== withPairs) affected++;
    for (const [i, prediction] of [baseline, withPairs].entries()) {
      errors[i].push((prediction - Number(game.blueWon)) ** 2);
    }
  }
  return { training: history.length, affected, baseline: mean(errors[0]), withPairs: mean(errors[1]) };
}
console.log(JSON.stringify({
  metric: "Brier score for holdout map winners (lower is better)",
  holdout: holdout.length, cutoff,
  recent200: evaluate(training.slice(-200)),
  fullHistory: evaluate(training),
}, null, 2));
