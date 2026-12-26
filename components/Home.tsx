"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createGame, lastGame } from "@/lib/client";
import { InstallApp } from "./InstallApp";
import { defaultDraft, SettingsFields, toSettings } from "./SettingsFields";

export function Home() {
  const router = useRouter();
  const [draft, setDraft] = useState(defaultDraft);
  const [code, setCode] = useState("");
  const [last, setLast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setLast(lastGame()), []);

  return (
    <main className="home">
      <h1>Party Tally</h1>
      <form
        className="settings"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError(null);
          try {
            router.push(`/g/${await createGame(toSettings(draft))}`);
          } catch (cause) {
            setError((cause as Error).message);
            setBusy(false);
          }
        }}
      >
        <SettingsFields draft={draft} onChange={setDraft} />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button button-wide" disabled={busy}>
          Create game
        </button>
      </form>
      <form
        className="name-form join-by-code"
        onSubmit={(event) => {
          event.preventDefault();
          router.push(`/g/${code}`);
        }}
      >
        <label htmlFor="code">Got a game code?</label>
        <div>
          <input
            id="code"
            value={code}
            required
            pattern="[A-Z]{4}"
            title="The four letters shown on the host’s screen"
            autoComplete="off"
            autoCapitalize="characters"
            onChange={(event) =>
              setCode(event.target.value.replace(/[^a-z]/gi, "").toUpperCase().slice(0, 4))
            }
          />
          <button className="button button-outline">Join</button>
        </div>
      </form>
      {last && (
        <p className="resume">
          <Link href={`/g/${last}`}>Go back to game {last}</Link>
        </p>
      )}
      <p className="resume">
        {/* A plain link: the TV page isn't part of the main app. */}
        <a href="/tv">Show the scores on a TV</a>
      </p>
      <InstallApp />
    </main>
  );
}
