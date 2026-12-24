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
assert.equal(latest.adjustment([{ wins: 20, rows: Array(20).fill(pair.rows[0]) }]), 0);
const spread = Array.from({ length: 20 }, (_, i) => ({
  ...pair.rows[0], side: 0, game: { blue: "Team " + (i % 3) },
}));
assert.equal(latest.adjustment([{ rows: spread, wins: 20 }]), 0.5);
assert.equal(latest.adjustment([{ rows: spread, wins: 0 }]), -0.5);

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

const ranked = build.ranking(archive);
assert.equal(ranked.total, archive.length);
assert.deepEqual(ranked.bans, build(archive).bans);
const sample = Array.from({ length: 12 }, (_, i) => ({
  date: i < 6 ? "2026-02-15" : "2026-01-01", blue: "T" + (i % 3), red: "R",
  blueWon: i < 6, bans: [i < 6 ? "aya" : "alice"], picks: [["enzo"], ["yue"]]
}));
const weighted = build.ranking(sample);
assert.equal(weighted.bans.get("aya"), 6);
assert.equal(weighted.banScores.get("aya") / weighted.banScores.get("alice"), 2);
const matchup = weighted.record("enzo", "against", "yue");
assert.equal(matchup.wins, 6);
assert.equal(matchup.rows.length, 12);
assert.ok(Math.abs(weighted.adjustment([matchup]) - 1/6) < 1e-10);
const beyond200 = build.ranking([...Array(200).fill(sample[0]), ...sample.slice(6)]);
assert.ok(beyond200.banScores.get("alice") > 0);
assert.equal(beyond200.record("enzo", "against", "yue").rows.length, 206);
console.log("Full archive, raw counts and weighted ban/pick checks passed");
