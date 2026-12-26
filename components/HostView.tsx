"use client";

import { useState, type ReactNode } from "react";
import type { Send } from "@/lib/client";
import { totalFor, type PublicGame, type PublicPlayer } from "@/lib/game";
import { colourOf } from "@/lib/palette";
import { describeRules, joinNames } from "@/lib/text";
import { Band } from "./Band";
import { Dialog } from "./Dialog";
import { HostLink } from "./HostLink";
import { JoinCode } from "./JoinCode";
import { NameForm } from "./NameForm";
import { Results } from "./Results";
import { Rounds } from "./Rounds";
import { ScoreInput } from "./ScoreInput";
import { SettingsFields, toDraft, toSettings } from "./SettingsFields";

interface Props {
  game: PublicGame;
  joinUrl: string;
  /** Only the phone that holds the original host key can share it. */
  backupUrl: string | null;
  send: Send;
  settle: () => Promise<PublicGame | null>;
}

export function HostView(props: Props) {
  if (props.game.phase === "lobby") return <Lobby {...props} />;
  if (props.game.phase === "finished") return <Finished {...props} />;
  return <Scoring {...props} />;
}

function PlayerManager({ game, send, backupUrl }: Pick<Props, "game" | "send" | "backupUrl">) {
  const [removing, setRemoving] = useState<PublicPlayer | null>(null);
  const remove = (player: PublicPlayer) => void send({ type: "removePlayer", playerId: player.id });
  return (
    <div className="players">
      <NameForm type="addPlayer" label="Add a player" button="Add" send={send} />
      <ul>
        {game.players.map((player) => (
          <li key={player.id}>
            <i style={{ background: colourOf(player) }} />
            <div>
              <strong>{player.name}</strong>
              {player.joined && <span>{player.host ? "Can host" : "On their phone"}</span>}
            </div>
            {player.joined && (
              <button
                type="button"
                className="link"
                aria-label={player.host ? `Stop ${player.name} hosting` : `Make ${player.name} a host`}
                onClick={() => void send({ type: "setHost", playerId: player.id, host: !player.host })}
              >
                {player.host ? "Stop hosting" : "Make host"}
              </button>
            )}
            <button
              type="button"
              className="link"
              aria-label={`Remove ${player.name}`}
              onClick={() => (game.rounds.length ? setRemoving(player) : remove(player))}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      {backupUrl && <HostLink url={backupUrl} />}
      {removing && (
        <Dialog
          title={`Remove ${removing.name}?`}
          closeLabel="Keep"
          onClose={() => setRemoving(null)}
          action={{ label: "Remove", onClick: () => remove(removing) }}
        >
          <p>Their scores from every round go too. You can’t undo this.</p>
        </Dialog>
      )}
    </div>
  );
}

function Lobby({ game, joinUrl, backupUrl, send }: Props) {
  const [draft, setDraft] = useState<ReturnType<typeof toDraft> | null>(null);
  const count = game.players.length;
  return (
    <div className="lobby">
      <JoinCode url={joinUrl} code={game.code} />
      <div className="lobby-side">
        <h1>Who’s playing?</h1>
        <PlayerManager game={game} send={send} backupUrl={backupUrl} />
        {draft ? (
          <form
            className="settings"
            onSubmit={async (event) => {
              event.preventDefault();
              if (await send({ type: "updateSettings", settings: toSettings(draft) })) setDraft(null);
            }}
          >
            <SettingsFields draft={draft} onChange={setDraft} />
            <button className="button button-outline">Save scoring</button>
          </form>
        ) : (
          <p className="rules">
            {describeRules(game.settings)}
            <button type="button" className="link" onClick={() => setDraft(toDraft(game.settings))}>
              Change
            </button>
          </p>
        )}
        {!draft && (
          <button
            type="button"
            className="button button-wide"
            disabled={count === 0}
            onClick={() => void send({ type: "start" })}
          >
            {count === 0
              ? "Add a player to start"
              : `Start with ${count} ${count === 1 ? "player" : "players"}`}
          </button>
        )}
      </div>
    </div>
  );
}

function Scoring({ game, joinUrl, backupUrl, send, settle }: Props) {
  const [showCode, setShowCode] = useState(false);
  const [missing, setMissing] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const round = game.rounds.length;
  const waiting = game.players.filter((p) => !(p.id in game.entries));

  const record = async () => {
    setBusy(true);
    await send({ type: "recordRound", round });
    setBusy(false);
  };

  // Tapping the button also saves the field being typed in, so wait for that first.
  const tryRecord = async () => {
    setBusy(true);
    const latest = await settle();
    setBusy(false);
    if (!latest || latest.rounds.length !== round) return;
    const names = latest.players.filter((p) => !(p.id in latest.entries)).map((p) => p.name);
    if (names.length) setMissing(names);
    else await record();
  };

  let status: ReactNode = "Everyone’s in";
  if (waiting.length === game.players.length) status = "Enter each score, or let phones send theirs";
  else if (waiting.length > 3) status = `Waiting for ${waiting.length} players`;
  else if (waiting.length) status = `Waiting for ${joinNames(waiting.map((p) => p.name))}`;

  return (
    <>
      <div className="round-heading">
        <div>
          <h1>Round {round + 1}</h1>
          <p>{describeRules(game.settings)}</p>
        </div>
        <button type="button" className="button button-outline" onClick={() => setShowCode(true)}>
          Show QR code
        </button>
      </div>
      <ul className="bands">
        {game.players.map((player) => (
          <Band
            key={player.id}
            player={player}
            total={totalFor(game, player.id)}
            settings={game.settings}
          >
            <ScoreInput
              key={round}
              label={player.name}
              value={game.entries[player.id] ?? null}
              onChange={(score) =>
                void send({ type: "enterScore", playerId: player.id, round, score })
              }
            />
          </Band>
        ))}
      </ul>
      <div className="column">
        <Rounds game={game} />
        <details className="panel">
          <summary>Players and hosts</summary>
          <PlayerManager game={game} send={send} backupUrl={backupUrl} />
        </details>
      </div>
      <div className="action-bar">
        <p role="status">{status}</p>
        <div>
          {round > 0 && (
            <button
              type="button"
              className="button button-outline"
              onClick={() => void send({ type: "undoRound", round })}
            >
              Fix round {round}
            </button>
          )}
          <button type="button" className="button" disabled={busy} onClick={() => void tryRecord()}>
            Record round {round + 1}
          </button>
        </div>
      </div>
      {showCode && (
        <Dialog title="Join the game" closeLabel="Close" onClose={() => setShowCode(false)}>
          <JoinCode url={joinUrl} code={game.code} />
        </Dialog>
      )}
      {missing && (
        <Dialog
          title="Some scores are missing"
          closeLabel="Go back"
          onClose={() => setMissing(null)}
          action={{ label: "Record as 0", onClick: () => void record() }}
        >
          <p>{joinNames(missing)} will get 0 for this round.</p>
        </Dialog>
      )}
    </>
  );
}

function Finished({ game, send }: Props) {
  const round = game.rounds.length;
  return (
    <Results game={game}>
      <div className="button-row">
        <button type="button" className="button" onClick={() => void send({ type: "playAgain" })}>
          Play again
        </button>
        <button
          type="button"
          className="button button-outline"
          onClick={() => void send({ type: "undoRound", round })}
        >
          Fix round {round}
        </button>
      </div>
    </Results>
  );
}
