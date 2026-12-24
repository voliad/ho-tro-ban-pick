import { mergeSnapshot } from "./merge-esports.mjs";
import { readFile, rename, writeFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const input = process.argv[2];
const source = process.argv[3];
if (!input || source !== "https://atg-tools.vercel.app/data/esports.json") throw Error("Invalid ATG source");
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
const incoming = ordered.flatMap((game, index) => {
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
const file = "app/draft/esports-games.json";
const previous = await readFile(file, "utf8").then(JSON.parse, error => {
  if (error.code !== "ENOENT") throw error;
});
const snapshot = mergeSnapshot(previous, { source, syncedAt: data.syncedAt, archive: incoming, rejected: rejected.length });
console.log(snapshot.archive.length + " archived, " + snapshot.games.length + " recent, " + rejected.length + " older invalid records excluded");
await writeFile(file + ".tmp", JSON.stringify(snapshot));
await rename(file + ".tmp", file);
