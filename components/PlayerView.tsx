"use client";

import { useState } from "react";
import type { Send } from "@/lib/client";
import { totalFor, type PublicGame, type PublicPlayer } from "@/lib/game";
import { colourOf } from "@/lib/palette";
import { describeRules, joinNames } from "@/lib/text";
import { Band } from "./Band";
import { NameForm } from "./NameForm";
import { Results, Standings } from "./Results";
import { Rounds } from "./Rounds";
import { ScoreInput } from "./ScoreInput";

interface Props {
  game: PublicGame;
  send: Send;
}

export function JoinView({ game, send }: Props) {
  const unclaimed = game.players.filter((p) => !p.joined);
  if (game.phase === "finished") return <Results game={game} />;
  return (
    <div className="column join">
      <h1>Join the game</h1>
      <p>{describeRules(game.settings)}</p>
      <NameForm type="join" label="Your name" button="Join" send={send} />
      {unclaimed.length > 0 && (
        <section>
          <h2>Already on the list? Tap your name</h2>
          <div className="claims">
            {unclaimed.map((p) => (
              <button
                key={p.id}
                type="button"
                style={{ background: colourOf(p) }}
                onClick={() => void send({ type: "claim", playerId: p.id })}
              >
                {p.name}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function PlayerView({ game, send, me }: Props & { me: PublicPlayer }) {
  if (game.phase === "finished") {
    return (
      <Results game={game}>
        <p>Stay on this page. If the host plays again, you’re already in.</p>
        <TakeOver send={send} />
      </Results>
    );
  }
  const round = game.rounds.length;
  return (
    <>
      <div className="round-heading">
        <div>
          <h1>{game.phase === "lobby" ? "You’re in" : `Round ${round + 1}`}</h1>
          <p>{describeRules(game.settings)}</p>
        </div>
      </div>
      <ul className="bands">
        <Band large player={me} total={totalFor(game, me.id)} settings={game.settings} note="You" />
      </ul>
      {game.phase === "lobby" ? (
        <p className="column">Waiting for the host to start.</p>
      ) : (
        <MyScore key={round} game={game} send={send} me={me} />
      )}
      <Standings game={game} skip={me.id} />
      <div className="column">
        <Rounds game={game} />
        <TakeOver send={send} />
      </div>
    </>
  );
}

function TakeOver({ send }: { send: Send }) {
  return (
    <details className="panel">
      <summary>Host’s phone stopped working?</summary>
      <p>Once the host has been gone for two minutes, you can run the game from this phone. All the scores are safe.</p>
      <button type="button" className="button button-outline" onClick={() => void send({ type: "takeOver" })}>
        Take over as host
      </button>
    </details>
  );
}

function MyScore({ game, send, me }: Props & { me: PublicPlayer }) {
  const saved = game.entries[me.id] ?? null;
  const [draft, setDraft] = useState<number | null>(saved);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const waiting = game.players.filter((p) => !(p.id in game.entries)).map((p) => p.name);

  if (saved !== null && !editing) {
    return (
      <div className="my-score">
        <p role="status">
          <strong>You scored {saved}</strong>
          {waiting.length > 3
            ? `Waiting for ${waiting.length} players`
            : waiting.length
              ? `Waiting for ${joinNames(waiting)}`
              : "Waiting for the host to record the round"}
        </p>
        <button
          type="button"
          className="button button-outline"
          onClick={() => {
            setDraft(saved);
            setEditing(true);
          }}
        >
          Change
        </button>
      </div>
    );
  }
  return (
    <form
      className="my-score"
      onSubmit={async (event) => {
        event.preventDefault();
        if (draft === null || busy) return;
        setBusy(true);
        const ok = await send({
          type: "enterScore",
          playerId: me.id,
          round: game.rounds.length,
          score: draft,
        });
        setBusy(false);
        if (ok) setEditing(false);
      }}
    >
      <ScoreInput live label="you" value={draft} onChange={setDraft} />
      <button className="button" disabled={draft === null || busy}>
        Save score
      </button>
    </form>
  );
}
