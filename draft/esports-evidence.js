((root) => {
  "use strict";

  // Newest first. Keep observed counts separate from ranking weights.
  function weights(games, strategy) {
    if (!strategy || !games.length) return games.map(() => 1);
    const latest = Date.parse(games[0].date);
    const raw = games.map((game, i) => {
      if (strategy === "bands") {
        const [start, end, share] = i < 200 ? [0, 200, .5] : i < 500 ? [200, 500, .25] :
          i < 1000 ? [500, 1000, .15] : [1000, games.length, .1];
        return share / (Math.min(end, games.length) - start);
      }
      const age = (latest - Date.parse(game.date)) / 86400000;
      const decay = strategy.days ? 2 ** (-age / strategy.days) : 1;
      return decay * (game.region === "VN" ? strategy.vn ?? 1 : 1);
    });
    const mean = raw.reduce((a, b) => a + b, 0) / raw.length;
    return raw.map(w => w / mean);
  }

  function build(games, { pick, ban } = {}) {
    const pickWeights = weights(games, pick);
    const banWeights = ban === pick ? pickWeights : weights(games, ban);
    const banScores = new Map();
    const played = new Map();
    const bans = new Map();
    const records = new Map();
    for (const [i, game] of games.entries()) {
      for (const id of new Set(game.bans)) {
        bans.set(id, (bans.get(id) ?? 0) + 1);
        banScores.set(id, (banScores.get(id) ?? 0) + banWeights[i]);
      }
      for (const [side, picks] of game.picks.entries()) {
        const won = side === (game.blueWon ? 0 : 1);
        for (const id of picks) {
          if (!played.has(id)) played.set(id, []);
          played.get(id).push({ game, won, side, weight: pickWeights[i] });
        }
      }
    }
    function record(id, kind, other) {
      const key = id + "|" + (kind ?? "") + "|" + (other ?? "");
      if (records.has(key)) return records.get(key);
      const rows = (played.get(id) ?? []).filter(({ game, side }) =>
        !other || game.picks[kind === "with" ? side : 1 - side].includes(other));
      const wins = rows.filter(row => row.won).length;
      const mass = rows.reduce((sum, row) => sum + row.weight, 0);
      const weightedWins = rows.reduce((sum, row) => sum + (row.won ? row.weight : 0), 0);
      const result = { kind, other, rows, wins, mass, weightedWins };
      records.set(key, result);
      return result;
    }
    function adjustment(records) {
      const supported = records.filter(({ rows }) => rows.length >= 10 &&
        new Set(rows.map(({ game, side }) => side === 0 ? game.blue : game.red)).size >= 3);
      const score = supported.reduce((sum, { rows, wins, mass = rows.length, weightedWins = wins }) =>
        sum + (2 * weightedWins - mass) / (mass + 12), 0);
      return Math.max(-0.5, Math.min(0.5, score));
    }
    return { record, adjustment, bans, banScores, total: games.length };
  }

  build.ranking = games => {
    const strategy = { days: 45 };
    return build(games, { pick: strategy, ban: strategy });
  };

  if (typeof module === "object") module.exports = build;
  else root.DRAFT_ESPORTS = build;
})(globalThis);
