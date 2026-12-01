const assert = require("node:assert/strict");
const build = require("../app/draft/esports-evidence.js");
const { games } = require("../app/draft/esports-games.json");

assert.equal(games.length, 200);
const latest = build(games);
assert.equal(latest.bans.get("tamyn"), 174);
assert.equal(latest.record("tamyn").rows.length, 23);
assert.equal(latest.record("marja").wins, 24);
const pair = latest.record("dolia", "with", "iggy");
assert.deepEqual([pair.wins, pair.rows.length], [2, 2]);
assert.equal(latest.adjustment([pair]), 0);
const encounters = latest.record("enzo", "against", "yue");
assert.deepEqual([encounters.wins, encounters.rows.length], [2, 2]);
assert.equal(latest.adjustment([{ ...pair, wins: 20, rows: Array(20).fill(pair.rows[0]) }]), 0);
const spread = Array.from({ length: 20 }, (_, i) => ({
  ...pair.rows[0], side: 0, game: { blue: "Team " + (i % 3) },
}));
assert.equal(latest.adjustment([{ ...pair, rows: spread, wins: 20 }]), 0.5);
assert.equal(latest.adjustment([{ ...pair, rows: spread, wins: 0 }]), -0.5);
console.log("Esports counts, teammate and opponent records, and ranking safeguards passed");
