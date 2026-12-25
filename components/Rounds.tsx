import type { PublicGame } from "@/lib/game";

export function Rounds({ game }: { game: PublicGame }) {
  if (game.rounds.length === 0) return null;
  return (
    <details className="panel">
      <summary>Round by round</summary>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Scores for each round">
        <table>
          <thead>
            <tr>
              <th scope="col">Round</th>
              {game.players.map((p) => (
                <th scope="col" key={p.id}>
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {game.rounds.map((round, i) => (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                {game.players.map((p) => (
                  <td key={p.id}>{round[p.id] ?? "–"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
