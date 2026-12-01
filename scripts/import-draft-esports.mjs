import { readFile, rename, writeFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const input = process.argv[2];
const source = process.argv[3];
if (!input || !/^https:\/\/github\.com\/tienanhkz\/ATG-Repository\/blob\/[0-9a-f]{7,40}\/data\/esports\.json$/.test(source ?? "")) {
  throw Error("Usage: node scripts/import-draft-esports.mjs esports.json <pinned ATG data URL>");
}
const data = JSON.parse(await readFile(input, "utf8"));
const window = {};
runInNewContext(await readFile("app/draft/heroes.js", "utf8"), { window });
const aliases = { "flowborn-xa-thu": "flowborn", "flowborn-phap-su": "flowborn-2", edras: "11596" };
const compact = id => id.replace(/-/g, "");
const roster = new Map(window.DRAFT_HEROES.map(hero => [compact(hero.id), hero.id]));
const resolve = slug => typeof slug === "string" ? roster.get(compact(aliases[slug] ?? slug)) : undefined;
const matches = new Map(data.matches.map(match => [match.id, match]));
const leagues = new Map(data.tournaments.map(league => [league.id, league.name]));
const teams = new Map(data.teams.map(team => [team.id, team.code]));
const leagueRegion = { aog: "VN", rpl: "TH", gcs: "TW", apl: "INT", aic: "INT" };
const rejected = [];
const ordered = [...data.games].sort((a, b) => matches.get(b.mid).date.localeCompare(matches.get(a.mid).date) ||
  b.mid - a.mid || b.g - a.g);
const archive = ordered.flatMap((game, index) => {
  const match = matches.get(game.mid);
  const league = leagues.get(match.tid);
  const blue = teams.get(game.bt);
  const red = teams.get(game.rt);
  const picks = [game.bp.map(resolve), game.rp.map(resolve)];
  const bans = [...game.bb, ...game.rb].map(resolve);
  const picked = picks.flat();
  const identity = id => id === "flowborn-2" ? "flowborn" : id;
  const region = leagueRegion[league?.split(" ")[0].toLowerCase()];
  if (!region || !blue || !red || blue === red || !/^\d{4}-\d\d-\d\d$/.test(match.date) ||
      !Number.isInteger(game.g) || game.g < 1 || ![game.bt, game.rt].includes(game.wt) ||
      picks.some(side => side.length !== 5) || [...picked, ...bans].some(id => !id) ||
      new Set(picked.map(identity)).size !== 10 || bans.some(id => picked.map(identity).includes(identity(id)))) {
    if (index < 200) throw Error("Invalid game in recent window " + game.mid + "/" + game.g);
    rejected.push(game.mid + "/" + game.g);
    return [];
  }
  return [{ league, region, date: match.date, blue, red, game: game.g, blueWon: game.wt === game.bt, picks, bans }];
});
const games = archive.slice(0, 200);
const gameKey = ({ league, date, blue, red, game }) =>
  JSON.stringify([league, date, ...[blue, red].sort(), game]);
if (games.length !== 200 || new Set(archive.map(gameKey)).size !== archive.length ||
    !Number.isFinite(Date.parse(data.syncedAt))) throw Error("Incomplete or duplicate snapshot");
const file = "app/draft/esports-games.json";
const previous = await readFile(file, "utf8").then(JSON.parse, error => {
  if (error.code !== "ENOENT") throw error;
});
if (previous) {
  const keys = new Set(archive.map(gameKey));
  const counts = new Map();
  for (const game of archive) counts.set(game.league, (counts.get(game.league) ?? 0) + 1);
  const previousCounts = new Map();
  for (const game of previous.archive ?? previous.games) previousCounts.set(game.league, (previousCounts.get(game.league) ?? 0) + 1);
  if (games[0].date < previous.games[0].date || games.at(-1).date < previous.games.at(-1).date ||
      Date.parse(data.syncedAt) < Date.parse(previous.syncedAt) || previous.games.some(game => !keys.has(gameKey(game))) ||
      [...previousCounts].some(([league, count]) => (counts.get(league) ?? 0) < count)) {
    throw Error("Snapshot would regress or lose games from a tournament");
  }
}
console.log(archive.length + " archived, " + games.length + " recent, " + rejected.length + " older invalid records excluded");
await writeFile(file + ".tmp", JSON.stringify({ source, syncedAt: data.syncedAt, games, archive, rejected: rejected.length }));
await rename(file + ".tmp", file);
