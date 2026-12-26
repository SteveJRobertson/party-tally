import { standings, type PublicGame } from "./game";
import { colourOf } from "./palette";
import { describeRules, joinNames, ordinal } from "./text";

/** Everything the TV shows, worked out here so the page itself stays simple enough for old TVs. */
export interface Board {
  version: number;
  phase: PublicGame["phase"];
  /** The host's next game, for the TV to switch to. */
  next: string | null;
  title: string;
  subtitle: string;
  rows: { id: string; name: string; note: string; total: number; colour: string; progress: number }[];
}

export function toBoard(game: PublicGame): Board {
  const ranked = standings(game);
  const played = game.rounds.length;
  const waiting = game.players.filter((p) => !(p.id in game.entries)).map((p) => p.name);
  const winners = ranked.filter((row) => row.rank === 1);

  let title = `Round ${played + 1}`;
  let subtitle = describeRules(game.settings);
  if (game.phase === "lobby") {
    title = "Who’s playing?";
  } else if (game.phase === "finished") {
    title = `${joinNames(winners.map((w) => w.player.name))} ${winners.length > 1 ? "tie" : "wins"}!`;
    subtitle = `Finished on ${winners[0]?.total} after ${played} ${played === 1 ? "round" : "rounds"}`;
  } else if (waiting.length === 0) {
    subtitle = "All scores are in";
  } else if (waiting.length < game.players.length) {
    subtitle = waiting.length > 3 ? `Waiting for ${waiting.length} players` : `Waiting for ${joinNames(waiting)}`;
  }

  return {
    version: game.version,
    phase: game.phase,
    next: game.nextCode ?? null,
    title,
    subtitle,
    rows: ranked.map(({ player, total, rank }) => ({
      id: player.id,
      name: player.name,
      note:
        game.phase === "playing" && player.id in game.entries
          ? "Score in"
          : played > 0
            ? ordinal(rank)
            : "",
      total,
      colour: colourOf(player),
      progress: Math.min(1, Math.max(0, total / game.settings.target)),
    })),
  };
}
