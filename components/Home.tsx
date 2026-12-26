"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createGame, lastGame, RequestError } from "@/lib/client";
import { InstallApp } from "./InstallApp";
import { defaultDraft, SettingsFields, toSettings } from "./SettingsFields";

export function Home() {
  const router = useRouter();
  const [draft, setDraft] = useState(defaultDraft);
  const [code, setCode] = useState("");
  const [last, setLast] = useState<string | null>(null);
  /** Null until the server asks for it. Browsers that have entered it before aren't asked. */
  const [passcode, setPasscode] = useState<string | null>(null);
  const passcodeInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setLast(lastGame()), []);
  const askForPasscode = passcode !== null;
  useEffect(() => {
    if (askForPasscode) passcodeInput.current?.focus();
  }, [askForPasscode]);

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
            router.push(`/g/${await createGame(toSettings(draft), passcode ?? undefined)}`);
          } catch (cause) {
            if (cause instanceof RequestError && cause.status === 401) setPasscode("");
            setError((cause as Error).message);
            setBusy(false);
          }
        }}
      >
        <SettingsFields draft={draft} onChange={setDraft} />
        {askForPasscode && (
          <div className="field passcode">
            <label htmlFor="passcode">Host passcode</label>
            <input
              ref={passcodeInput}
              id="passcode"
              type="password"
              autoComplete="current-password"
              required
              value={passcode}
              onChange={(event) => setPasscode(event.target.value)}
            />
          </div>
        )}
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
