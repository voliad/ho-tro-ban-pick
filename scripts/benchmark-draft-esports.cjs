const assert = require("node:assert/strict");
const build = require("../app/draft/esports-evidence.js");
const { archive } = require("../app/draft/esports-games.json");
const options = {
  recent200: null, equal: null, bands: "bands", vn: { vn: 1.5 },
  d180: { days: 180 }, d90: { days: 90 }, d45: { days: 45 },
  d21: { days: 21 }, d10: { days: 10 }, d45vn: { days: 45, vn: 1.5 },
};
const mean = a => a.reduce((sum, x) => sum + x, 0) / a.length;
// Isolate the actual pair signal used in draft, without adding a hero win-rate
// predictor absent from production. Top-three ban overlap is a popularity proxy.
function evaluate(name, history, test) {
  const strategy = options[name];
  const index = name === "production" ? build.ranking(history) : build(name === "recent200" ? history.slice(0, 200) : history,
    { pick: strategy, ban: strategy });
  const top = [...index.banScores].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3).map(([id]) => id);
  let error = 0, hits = 0;
  for (const game of test) {
    hits += top.filter(id => game.bans.includes(id)).length;
    const scores = game.picks.map((allies, side) => mean(allies.map(id => index.adjustment([
      ...allies.filter(other => other !== id).map(other => index.record(id, "with", other)),
      ...game.picks[1 - side].map(other => index.record(id, "against", other)),
    ]))));
    error += (.5 + (scores[0] - scores[1]) / 10 - Number(game.blueWon)) ** 2;
  }
  return { error, hits };
}
function compare(boundaries, names) {
  const totals = names.map(name => ({ name, error: 0, hits: 0 }));
  let count = 0;
  for (const [i, date] of boundaries.slice(0, -1).entries()) {
    const history = archive.filter(g => g.date < date);
    const test = archive.filter(g => g.date >= date && g.date < boundaries[i + 1]);
    assert.ok(history.length && test.length);
    count += test.length;
    for (const row of totals) {
      const { error, hits } = evaluate(row.name, history, test);
      row.error += error;
      row.hits += hits;
    }
  }
  const results = totals.map(({ name, error, hits }) =>
    ({ name, games: count, brier: error / count, banPrecision3: hits / (3 * count) }));
  console.table(results);
  return results;
}
const dates = [.4, .5, .6, .7, .8, .9].map(f => archive[archive.length - 1 - Math.floor(archive.length * f)].date);
console.log("Validation then holdout from", dates[4]);
const validation = compare(dates.slice(0, 5), Object.keys(options)).slice(1);
const pick = validation.toSorted((a, b) => a.brier - b.brier)[0].name;
const ban = validation.toSorted((a, b) => b.banPrecision3 - a.banPrecision3)[0].name;
console.log({ pick, ban });
compare([...dates.slice(4), "9999"], [...new Set(["recent200", "equal", pick, ban, "production"])]);
