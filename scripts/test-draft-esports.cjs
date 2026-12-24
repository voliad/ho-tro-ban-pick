const assert = require("node:assert/strict");
const build = require("../app/draft/esports-evidence.js");
const suggestPairs = require("../app/draft/pick-pairs.js");
const { games, archive } = require("../app/draft/esports-games.json");

assert.equal(games.length, 200);
assert.deepEqual(games, archive.slice(0, 200));
assert.ok(archive.some(game => game.league === "AOG Spring 2026" && game.region === "VN"));
const latest = build(games);
// Use fixed rows for scoring tests so daily roster changes cannot break CI.
assert.equal(latest.total, 200);
assert.equal(latest.bans.get("tamyn") ?? 0, games.filter(g => g.bans.includes("tamyn")).length);
assert.equal(latest.record("marja").wins, games.filter(g => g.picks[g.blueWon ? 0 : 1].includes("marja")).length);
const fixture = build([{ blue: "A", red: "B", blueWon: true, bans: [], picks: [["dolia", "iggy"], ["enzo", "yue"]] }]);
const pair = fixture.record("dolia", "with", "iggy");
assert.deepEqual([pair.wins, pair.rows.length], [1, 1]);
assert.equal(latest.adjustment([pair]), 0);
assert.equal(fixture.record("enzo", "against", "yue").rows.length, 0);
assert.equal(fixture.record("enzo", "against", "iggy").rows.length, 1);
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
