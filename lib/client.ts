"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Action, PublicGame, Settings } from "./game";

export interface Identity {
  hostToken?: string;
  playerId?: string;
  token?: string;
}

const ACTIVE_POLL_MS = 1_500;
const IDLE_POLL_MS = 3_000;
const PRESENCE_MS = 45_000;
const LAST_GAME = "party-tally:last";
const identityKey = (code: string) => `party-tally:game:${code}`;

export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

// Storage can be blocked in private browsing. The game still works until the page is closed.
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export function loadIdentity(code: string): Identity {
  try {
    return JSON.parse(read(identityKey(code)) ?? "{}") as Identity;
  } catch {
    return {};
  }
}

export function saveIdentity(code: string, identity: Identity) {
  write(identityKey(code), JSON.stringify(identity));
  write(LAST_GAME, code);
}

/** Private host links carry their key after the #, which browsers never send to the server. */
const HOST_HASH = "#host=";
export const hostLink = (joinUrl: string, hostToken: string) => `${joinUrl}${HOST_HASH}${hostToken}`;

function openIdentity(code: string): Identity {
  const saved = loadIdentity(code);
  if (!location.hash.startsWith(HOST_HASH)) return saved;
  const identity = { ...saved, hostToken: location.hash.slice(HOST_HASH.length) };
  saveIdentity(code, identity);
  history.replaceState(history.state, "", location.pathname);
  return identity;
}

export const lastGame = () => read(LAST_GAME);

async function request<T>(url: string, init?: RequestInit): Promise<T | null> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, cache: "no-store" });
  } catch {
    throw new RequestError("No connection. Check your internet and try again.", 0);
  }
  if (response.status === 204) return null;
  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new RequestError(body.error ?? "Something went wrong. Try again.", response.status);
  }
  return body;
}

/** Throws a RequestError with status 401 when a host passcode is needed. */
export async function createGame(settings: Settings, passcode?: string): Promise<string> {
  const code = lastGame();
  const saved = code ? loadIdentity(code) : {};
  const token = saved.hostToken ?? saved.token;
  const body = await request<{ game: PublicGame; hostToken: string }>("/api/games", {
    method: "POST",
    body: JSON.stringify({ ...settings, passcode, previous: code && token ? { code, token } : undefined }),
  });
  saveIdentity(body!.game.code, { hostToken: body!.hostToken });
  return body!.game.code;
}

export type Send = (action: Action) => Promise<boolean>;

/** Keeps a game in sync with the server and sends actions one at a time, in order. */
export function useGame(code: string) {
  const [game, setGame] = useState<PublicGame | null>(null);
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef<PublicGame | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const accept = useCallback((next: PublicGame) => {
    // A slow poll can arrive after a newer save. Never go backwards.
    if (latest.current && next.version < latest.current.version) return;
    latest.current = next;
    setGame(next);
  }, []);

  useEffect(() => setIdentity(openIdentity(code)), [code]);

  const isHost = Boolean(
    identity?.hostToken || game?.players.some((p) => p.host && p.id === identity?.playerId),
  );
  useEffect(() => {
    if (!isHost) return;
    const checkIn = async () => {
      if (document.visibilityState !== "visible") return;
      const saved = loadIdentity(code);
      try {
        await request(`/api/games/${code}/presence`, {
          method: "POST",
          headers: { Authorization: `Bearer ${saved.hostToken ?? saved.token}` },
        });
      } catch (cause) {
        // A mistyped or out-of-date host link. Carry on as an ordinary player.
        if ((cause as RequestError).status === 403 && saved.hostToken) {
          const { hostToken: _wrong, ...rest } = saved;
          saveIdentity(code, rest);
          setIdentity(rest);
          setError("That host link doesn’t work for this game.");
        }
      }
    };
    void checkIn();
    const timer = setInterval(checkIn, PRESENCE_MS);
    document.addEventListener("visibilitychange", checkIn);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", checkIn);
    };
  }, [code, isHost]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    const poll = async () => {
      clearTimeout(timer);
      if (document.visibilityState === "visible") {
        try {
          const version = latest.current?.version ?? "";
          const body = await request<{ game: PublicGame }>(`/api/games/${code}?version=${version}`);
          if (stopped) return;
          if (body) accept(body.game);
          setOffline(false);
        } catch (cause) {
          if (stopped) return;
          const { status, message } = cause as RequestError;
          if (status === 404 || ((status === 503 || status === 429) && !latest.current)) {
            setMissing(message);
            return;
          }
          setOffline(true);
        }
      }
      clearTimeout(timer);
      timer = setTimeout(poll, latest.current?.phase === "finished" ? IDLE_POLL_MS : ACTIVE_POLL_MS);
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    void poll();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [code, accept]);

  const send: Send = useCallback(
    (action) => {
      const run = async () => {
        try {
          const saved = loadIdentity(code);
          const token = saved.hostToken ?? saved.token;
          const body = await request<{ game: PublicGame; identity?: Identity }>(`/api/games/${code}`, {
            method: "POST",
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            body: JSON.stringify(action),
          });
          if (body!.identity) {
            const next = { ...saved, ...body!.identity };
            saveIdentity(code, next);
            setIdentity(next);
          }
          accept(body!.game);
          setError(null);
          return true;
        } catch (cause) {
          setError((cause as Error).message);
          return false;
        }
      };
      const result = queue.current.then(run);
      queue.current = result;
      return result;
    },
    [code, accept],
  );

  /** Waits for anything still saving, then returns the newest game. */
  const settle = useCallback(async () => {
    await queue.current;
    return latest.current;
  }, []);

  return { game, identity, isHost, missing, offline, error, clearError: () => setError(null), send, settle };
}
