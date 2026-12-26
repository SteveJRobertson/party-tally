import { applyAction, createGame, GameError, isHostToken, type Action, type Game, type Result, type Settings } from "./game";

/** Games are deleted two days after the last change. */
const TTL_SECONDS = 60 * 60 * 48;
const MAX_ATTEMPTS = 20;
/** Hosts check in every 45 seconds, so this allows for a missed one. */
const HOST_PRESENT_SECONDS = 120;
/** Wrong guesses allowed from one network before it has to wait. */
const GUESS_LIMITS = { passcode: 10, code: 50 };
const GUESS_SECONDS = 15 * 60;
/** No vowels or lookalikes, so codes are easy to read out and never spell a word. */
const CODE_LETTERS = "BCDFGHJKMNPQRSTVWXZ";

interface Backend {
  get(key: string): Promise<string | null>;
  /** Reads two keys in one round trip. */
  getPair(first: string, second: string): Promise<(string | null)[]>;
  create(key: string, value: string): Promise<boolean>;
  /** Writes only if the stored value is still `expected`. */
  swap(key: string, expected: string, value: string): Promise<boolean>;
  /** Sets a flag that clears itself after `seconds`. */
  flag(key: string, seconds: number): Promise<void>;
  /** Adds one to a counter that clears itself `seconds` after the first. */
  count(key: string, seconds: number): Promise<void>;
}

const SWAP_SCRIPT = `
if redis.call("GET", KEYS[1]) == ARGV[1] then
  redis.call("SET", KEYS[1], ARGV[2], "EX", ARGV[3])
  return 1
end
return 0`;

const COUNT_SCRIPT = `
if redis.call("INCR", KEYS[1]) == 1 then
  redis.call("EXPIRE", KEYS[1], ARGV[1])
end
return 1`;

function redisBackend(url: string, token: string): Backend {
  const run = async (...command: (string | number)[]): Promise<unknown> => {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(command),
      cache: "no-store",
    });
    const body = (await response.json()) as { result?: unknown; error?: string };
    if (!response.ok || body.error) throw new Error(`Redis: ${body.error ?? response.status}`);
    return body.result;
  };
  return {
    get: async (key) => (await run("GET", key)) as string | null,
    getPair: async (first, second) => (await run("MGET", first, second)) as (string | null)[],
    create: async (key, value) => (await run("SET", key, value, "NX", "EX", TTL_SECONDS)) === "OK",
    swap: async (key, expected, value) =>
      (await run("EVAL", SWAP_SCRIPT, 1, key, expected, value, TTL_SECONDS)) === 1,
    flag: async (key, seconds) => void (await run("SET", key, "1", "EX", seconds)),
    count: async (key, seconds) => void (await run("EVAL", COUNT_SCRIPT, 1, key, seconds)),
  };
}

const globalStore = globalThis as { partyTallyGames?: Map<string, string> };

function memoryBackend(): Backend {
  const games = (globalStore.partyTallyGames ??= new Map());
  return {
    get: async (key) => games.get(key) ?? null,
    getPair: async (first, second) => [games.get(first) ?? null, games.get(second) ?? null],
    create: async (key, value) => !games.has(key) && Boolean(games.set(key, value)),
    swap: async (key, expected, value) => games.get(key) === expected && Boolean(games.set(key, value)),
    flag: async (key, seconds) => {
      games.set(key, "1");
      setTimeout(() => games.delete(key), seconds * 1_000).unref();
    },
    count: async (key, seconds) => {
      const before = games.get(key);
      games.set(key, String(Number(before ?? 0) + 1));
      if (before === undefined) setTimeout(() => games.delete(key), seconds * 1_000).unref();
    },
  };
}

function backend(): Backend {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return redisBackend(url, token);
  // Serverless instances don't share memory, so scores would go missing.
  if (process.env.VERCEL) {
    throw new GameError(
      "No database is connected. In Vercel, add Upstash Redis under Storage, then redeploy.",
      503,
    );
  }
  return memoryBackend();
}

const keyFor = (code: string) => `party-tally:${code}`;
const presenceKey = (code: string) => `${keyFor(code)}:host`;
const notFound = () =>
  new GameError("No game found with that code. It may have expired.", 404);

type Guess = keyof typeof GUESS_LIMITS;
const guessKey = (kind: Guess, visitor: string) => `party-tally:guesses:${kind}:${visitor}`;

export const countGuess = (kind: Guess, visitor: string) =>
  backend().count(guessKey(kind, visitor), GUESS_SECONDS);

export async function guessesUsedUp(kind: Guess, visitor: string): Promise<boolean> {
  return Number(await backend().get(guessKey(kind, visitor))) >= GUESS_LIMITS[kind];
}

/** Reads a stored game, counting wrong codes so that nobody can find games by trying them all. */
async function readRaw(code: string, visitor: string | null): Promise<string> {
  if (visitor === null) {
    const raw = await backend().get(keyFor(code));
    if (!raw) throw notFound();
    return raw;
  }
  const [raw, guesses] = await backend().getPair(keyFor(code), guessKey("code", visitor));
  if (Number(guesses) >= GUESS_LIMITS.code) {
    throw new GameError("Too many wrong game codes. Try again in 15 minutes.", 429);
  }
  if (!raw) {
    await countGuess("code", visitor);
    throw notFound();
  }
  return raw;
}

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint32Array(4));
  return Array.from(bytes, (n) => CODE_LETTERS[n % CODE_LETTERS.length]).join("");
}

export async function newGame(settings: Settings): Promise<Game> {
  const store = backend();
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const code = randomCode();
    const game = createGame(code, crypto.randomUUID(), settings);
    if (await store.create(keyFor(code), JSON.stringify(game))) return game;
  }
  throw new GameError("Couldn't find a free game code. Try again.", 503);
}

export async function readGame(code: string, visitor: string): Promise<Game> {
  return JSON.parse(await readRaw(code, visitor)) as Game;
}

/** Records that a host is connected. Throws if the token isn't a host's. */
export async function markHostPresent(code: string, token: string | null, visitor: string): Promise<void> {
  if (!isHostToken(await readGame(code, visitor), token)) {
    throw new GameError("You're not a host of this game.", 403);
  }
  await backend().flag(presenceKey(code), HOST_PRESENT_SECONDS);
}

/** Retries when another phone saves first, so simultaneous scores are never lost. */
export async function updateGame(
  code: string,
  action: Action,
  token: string | null,
  visitor: string | null,
): Promise<Result> {
  const store = backend();
  const hostAway = action.type === "takeOver" && (await store.get(presenceKey(code))) === null;
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const raw = await readRaw(code, visitor);
    const result = applyAction(JSON.parse(raw) as Game, action, {
      token,
      newId: () => crypto.randomUUID(),
      hostAway,
    });
    if (await store.swap(keyFor(code), raw, JSON.stringify(result.game))) return result;
    await new Promise((resolve) => setTimeout(resolve, Math.random() * 40 * (i + 1)));
  }
  throw new GameError("Lots of scores are coming in at once. Try again.", 503);
}
