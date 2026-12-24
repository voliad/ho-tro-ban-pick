import assert from "node:assert/strict";
import { mergeSnapshot } from "./merge-esports.mjs";

const archive = Array.from({ length: 201 }, (_, i) => ({
  date: "2026-12-01", league: "AIC 2026", blue: "BOX", red: "BOOM",
  game: i + 1, bans: ["aya"], blueWon: false
}));
const old = { source: "old", syncedAt: "2026-12-01", archive };
const incoming = archive.slice(1).map(game => ({ ...game, red: "BME" }));
incoming[0].bans = ["aya", "bolt-baron"];
const next = { source: "new", syncedAt: "2026-12-02", archive: incoming };
const merged = mergeSnapshot(old, next);
assert.equal(merged.archive.length, 201);
assert.deepEqual(merged.archive.at(-1), archive[0]);
assert.deepEqual(merged.games, incoming);
assert.deepEqual(merged.revisions.map(r => r.game), archive.slice(1));
assert.deepEqual(mergeSnapshot(merged, next), merged);
assert.throws(() => mergeSnapshot(old, { ...next, syncedAt: "2026-11-30" }), /stale/);
assert.throws(() => mergeSnapshot(old, { ...next, archive: [...incoming, archive[1]] }), /Duplicate/);
for (const change of [{ blueWon: true }, { bans: [] }]) {
  assert.throws(() => mergeSnapshot(old, { ...next, archive: [{ ...incoming[0], ...change }, ...incoming.slice(1)] }), /Conflicting/);
}
console.log("Merge, history, duplicate, conflict and stale feed checks passed");
