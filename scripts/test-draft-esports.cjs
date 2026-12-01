const assert = require("node:assert/strict");
const build = require("../app/draft/esports-evidence.js");
const suggestPairs = require("../app/draft/pick-pairs.js");
const { games, archive } = require("../app/draft/esports-games.json");

assert.equal(games.length, 200);
assert.deepEqual(games, archive.slice(0, 200));
assert.ok(archive.some(game => game.league === "AOG Spring 2026" && game.region === "VN"));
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

const entries = [
  { id: "flowborn", fitLanes: ["Xạ thủ"], score: 10 },
  { id: "flowborn-2", fitLanes: ["Đường giữa"], score: 9 },
  { id: "dolia", fitLanes: ["Trợ thủ"], score: 6 },
  { id: "elandorr", fitLanes: ["Xạ thủ", "Đi rừng"], score: 3 },
];
const combos = suggestPairs(entries, "Xạ thủ", id => id === "flowborn-2" ? "flowborn" : id,
  (a, aLane, b, bLane) => ({ points: a === "dolia" && bLane === "Xạ thủ" ? 12 : 0 }));
assert.deepEqual([combos[0].ids, combos[0].lanes], [["dolia", "elandorr"], ["Trợ thủ", "Xạ thủ"]]);
assert.ok(combos.every(({ ids, lanes }) => !(ids.includes("flowborn") && ids.includes("flowborn-2")) &&
  lanes.includes("Xạ thủ") && lanes[0] !== lanes[1]));
console.log("Esports counts, teammate and opponent records, and ranking safeguards passed");
