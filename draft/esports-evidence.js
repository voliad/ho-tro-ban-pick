((root) => {
  "use strict";

  function build(games) {
    const played = new Map();
    const bans = new Map();
    const records = new Map();
    for (const game of games) {
      for (const id of new Set(game.bans)) bans.set(id, (bans.get(id) ?? 0) + 1);
      for (const [side, picks] of game.picks.entries()) {
        const won = side === (game.blueWon ? 0 : 1);
        for (const id of picks) {
          if (!played.has(id)) played.set(id, []);
          played.get(id).push({ game, won, side });
        }
      }
    }
    function record(id, kind, other) {
      const key = id + "|" + (kind ?? "") + "|" + (other ?? "");
      if (records.has(key)) return records.get(key);
      const rows = (played.get(id) ?? []).filter(({ game, side }) =>
        !other || game.picks[kind === "with" ? side : 1 - side].includes(other));
      const wins = rows.filter(row => row.won).length;
      const result = { kind, other, rows, wins };
      records.set(key, result);
      return result;
    }
    function adjustment(records) {
      const supported = records.filter(({ rows }) => rows.length >= 10 &&
        new Set(rows.map(({ game, side }) => side === 0 ? game.blue : game.red)).size >= 3);
      const score = supported.reduce((sum, { rows, wins }) =>
        sum + (2 * wins - rows.length) / (rows.length + 12), 0);
      return Math.max(-0.5, Math.min(0.5, score));
    }
    return { record, adjustment, bans, total: games.length };
  }

  if (typeof module === "object") module.exports = build;
  else root.DRAFT_ESPORTS = build;
})(globalThis);
