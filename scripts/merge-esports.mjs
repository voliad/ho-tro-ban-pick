import { isDeepStrictEqual } from "node:util";

// ATG changed BOOM Esports' code to BME in the Vercel feed.
const code = team => team === "BOOM" ? "BME" : team;
const key = ({ league, date, blue, red, game }) =>
  JSON.stringify([league, date, ...[code(blue), code(red)].sort(), game]);

export function mergeSnapshot(previous, next) {
  const old = previous?.archive ?? previous?.games ?? [];
  const incoming = next.archive;
  if (incoming.length < 200 || !Number.isFinite(Date.parse(next.syncedAt)) ||
      previous && (Date.parse(next.syncedAt) < Date.parse(previous.syncedAt) ||
        incoming[0].date < old[0].date || incoming[199].date < old[199].date)) {
    throw Error("Incomplete or stale ATG snapshot");
  }
  const merged = new Map(incoming.map(g => [key(g), g]));
  if (merged.size !== incoming.length || new Set(old.map(key)).size !== old.length) {
    throw Error("Duplicate game in snapshot");
  }
  const revisions = [...(previous?.revisions ?? [])];
  for (const game of old) {
    const id = key(game);
    const current = merged.get(id);
    if (!current) {
      merged.set(id, game);
    } else if (!isDeepStrictEqual(game, current)) {
      // Only accept a verified team alias or additional bans. Never silently
      // overwrite a result, swap sides or remove an existing ban.
      const normalized = { ...game, blue: code(game.blue), red: code(game.red), bans: current.bans };
      if (!isDeepStrictEqual(normalized, current) || game.bans.some(b => !current.bans.includes(b))) {
        throw Error("Conflicting game requires review: " + id);
      }
      revisions.push({ source: previous.source, syncedAt: previous.syncedAt, game });
    }
  }
  const archive = [...merged.values()].sort((a, b) => b.date.localeCompare(a.date));
  return { ...next, games: archive.slice(0, 200), archive, revisions };
}
