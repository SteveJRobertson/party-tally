import type { ReactNode } from "react";
import { standings, type PublicGame } from "@/lib/game";
import { joinNames } from "@/lib/text";
import { Band } from "./Band";
import { Rounds } from "./Rounds";

export function Standings({ game, skip }: { game: PublicGame; skip?: string }) {
  return (
    <ol className="bands">
      {standings(game)
        .filter(({ player }) => player.id !== skip)
        .map(({ player, total, rank }) => (
          <Band
            key={player.id}
            player={player}
            total={total}
            settings={game.settings}
            note={game.rounds.length > 0 ? ordinal(rank) : undefined}
          />
        ))}
    </ol>
  );
}

function ordinal(n: number) {
  const suffix = { one: "st", two: "nd", few: "rd", other: "th" } as Record<string, string>;
  return `${n}${suffix[new Intl.PluralRules("en", { type: "ordinal" }).select(n)]}`;
}

export function Results({ game, children }: { game: PublicGame; children?: ReactNode }) {
  const winners = standings(game).filter((s) => s.rank === 1);
  const names = joinNames(winners.map((w) => w.player.name));
  const count = game.rounds.length;
  return (
    <>
      <section className="winner-banner" role="status">
        <h1>
          {names} {winners.length > 1 ? "tie" : "wins"}!
        </h1>
        <p>
          Finished on {winners[0]?.total} after {count} {count === 1 ? "round" : "rounds"}
        </p>
      </section>
      <Standings game={game} />
      <div className="column">
        {children}
        <Rounds game={game} />
      </div>
    </>
  );
}
