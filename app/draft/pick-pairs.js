((root) => {
  "use strict";

  function suggestPairs(entries, focus, heroKey, synergy) {
    const pairs = [];
    for (const [index, a] of entries.entries()) {
      for (const b of entries.slice(index + 1)) {
        if (heroKey(a.id) === heroKey(b.id)) continue;
        let best;
        for (const aLane of a.fitLanes) {
          for (const bLane of b.fitLanes) {
            if (aLane === bLane || (focus && ![aLane, bLane].includes(focus))) continue;
            const bonus = synergy(a.id, aLane, b.id, bLane);
            const score = (a.laneScores?.[aLane] ?? a.score) + (b.laneScores?.[bLane] ?? b.score) + bonus.points;
            if (!best || score > best.score) best = { ids: [a.id, b.id], lanes: [aLane, bLane], score, note: bonus.note };
          }
        }
        if (best) pairs.push(best);
      }
    }
    return pairs.sort((a, b) => b.score - a.score).slice(0, 3);
  }

  if (typeof module === "object") module.exports = suggestPairs;
  else root.DRAFT_PICK_PAIRS = suggestPairs;
})(globalThis);
