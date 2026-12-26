"use client";

import Link from "next/link";
import { useGame } from "@/lib/client";
import { useWakeLock } from "@/lib/wakeLock";
import { HostView } from "./HostView";
import { JoinView, PlayerView } from "./PlayerView";

export function GameScreen({ code, joinUrl }: { code: string; joinUrl: string }) {
  const { game, identity, missing, offline, error, clearError, send, settle } = useGame(code);
  const me = game?.players.find((p) => p.id === identity?.playerId);
  const takingPart = Boolean(identity?.hostToken || me);
  useWakeLock(takingPart && game !== null && game.phase !== "finished");

  if (missing) {
    return (
      <main className="column join">
        <h1>Can’t open game {code}</h1>
        <p>{missing}</p>
        <Link className="button" href="/">
          Go to the start page
        </Link>
      </main>
    );
  }
  if (!game || !identity) {
    return (
      <main className="column join">
        <p role="status">{offline ? "No connection. Trying again…" : "Opening the game…"}</p>
      </main>
    );
  }

  return (
    <main className="game">
      {identity.hostToken ? (
        <HostView game={game} joinUrl={joinUrl} send={send} settle={settle} />
      ) : me ? (
        <PlayerView game={game} send={send} me={me} />
      ) : (
        <JoinView game={game} send={send} />
      )}
      <p className="column home-link">
        <Link href="/">Start page</Link>
      </p>
      {(error || offline) && (
        <div className="notice" role="alert">
          <p>{error ?? "No connection. Scores will catch up when you’re back online."}</p>
          {error && (
            <button type="button" className="link" onClick={clearError}>
              Dismiss
            </button>
          )}
        </div>
      )}
    </main>
  );
}
