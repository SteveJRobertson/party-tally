/** Pure game rules. No storage, no network: everything here is unit tested. */

export type Direction = "up" | "down";
export type Winner = "highest" | "lowest";
export type Phase = "lobby" | "playing" | "finished";

export interface Settings {
  direction: Direction;
  /** Counting up: the score that ends the game. Counting down: the starting score. */
  target: number;
  winner: Winner;
}

export interface Player {
  id: string;
  name: string;
  /** Index into the player colour palette. */
  colour: number;
  /** Set once somebody has joined as this player on their own phone. */
  token: string | null;
  /** Can run the game as well as play. Missing on games saved before this existed. */
  host?: boolean;
}

export type Scores = Record<string, number>;

export interface Game {
  code: string;
  version: number;
  hostToken: string;
  settings: Settings;
  phase: Phase;
  players: Player[];
  /** Completed rounds, oldest first. */
  rounds: Scores[];
  /** Scores entered for the round in progress. */
  entries: Scores;
  /** The host's next game, so TVs and players can follow them to it. */
  nextCode?: string;
}

export type PublicPlayer = Omit<Player, "token" | "host"> & { joined: boolean; host: boolean };
export type PublicGame = Omit<Game, "hostToken" | "players"> & {
  players: PublicPlayer[];
};

export type Action =
  | { type: "join"; name: string }
  | { type: "claim"; playerId: string }
  | { type: "addPlayer"; name: string }
  | { type: "removePlayer"; playerId: string }
  | { type: "updateSettings"; settings: Settings }
  | { type: "start" }
  | { type: "enterScore"; playerId: string; round: number; score: number | null }
  | { type: "recordRound"; round: number }
  | { type: "undoRound"; round: number }
  | { type: "playAgain" }
  | { type: "setHost"; playerId: string; host: boolean }
  | { type: "takeOver" }
  | { type: "followOn"; code: string };

export const MAX_PLAYERS = 20;
export const MAX_NAME = 20;
export const MAX_SCORE = 99_999;
export const MAX_ROUNDS = 200;
export const CODE_PATTERN = /^[A-Z]{4}$/;

export class GameError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

const isInt = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

export function parseSettings(input: unknown): Settings {
  const s = (input ?? {}) as Partial<Settings>;
  if (s.direction !== "up" && s.direction !== "down") {
    throw new GameError("Choose whether to count up or down.");
  }
  if (!isInt(s.target, 1, MAX_SCORE)) {
    throw new GameError(`Enter a whole number from 1 to ${MAX_SCORE}.`);
  }
  if (s.winner !== "highest" && s.winner !== "lowest") {
    throw new GameError("Choose who wins.");
  }
  return { direction: s.direction, target: s.target, winner: s.winner };
}

export function createGame(code: string, hostToken: string, settings: Settings): Game {
  return {
    code,
    version: 1,
    hostToken,
    settings,
    phase: "lobby",
    players: [],
    rounds: [],
    entries: {},
  };
}

type Scored = Pick<PublicGame, "settings" | "rounds"> & { players: { id: string }[] };

/** Running total for one player. Counting down stops at zero. */
export function totalFor(game: Pick<Scored, "settings" | "rounds">, playerId: string): number {
  const { direction, target } = game.settings;
  const down = direction === "down";
  return game.rounds.reduce(
    (total, round) => {
      const score = round[playerId] ?? 0;
      return down ? Math.max(0, total - score) : total + score;
    },
    down ? target : 0,
  );
}

export function isOver(game: Scored): boolean {
  const { direction, target } = game.settings;
  return game.players.some(({ id }) => {
    const total = totalFor(game, id);
    return direction === "up" ? total >= target : total <= 0;
  });
}

/** Players best first, with shared ranks for ties (1, 1, 3). */
export function standings<P extends { id: string }>(
  game: Pick<Scored, "settings" | "rounds"> & { players: P[] },
): { player: P; total: number; rank: number }[] {
  const sign = game.settings.winner === "highest" ? -1 : 1;
  const rows = game.players
    .map((player) => ({ player, total: totalFor(game, player.id) }))
    .sort((a, b) => sign * (a.total - b.total));
  return rows.map((row) => ({
    ...row,
    rank: rows.findIndex((other) => other.total === row.total) + 1,
  }));
}

export function toPublic(game: Game): PublicGame {
  const { hostToken: _hostToken, players, ...rest } = game;
  return {
    ...rest,
    players: players.map(({ token, host, ...player }) => ({
      ...player,
      joined: token !== null,
      host: Boolean(host),
    })),
  };
}

function cleanName(game: Game, input: unknown): string {
  const name = typeof input === "string" ? input.replace(/\s+/g, " ").trim() : "";
  if (!name) throw new GameError("Enter a name.");
  if (name.length > MAX_NAME) throw new GameError(`Use ${MAX_NAME} characters or fewer.`);
  if (game.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    throw new GameError(`${name} is already playing. Use a different name.`, 409);
  }
  return name;
}

function nextColour(game: Game): number {
  const used = new Set(game.players.map((p) => p.colour));
  let colour = 0;
  while (used.has(colour)) colour++;
  return colour;
}

function omit(scores: Scores, id: string): Scores {
  const { [id]: _removed, ...rest } = scores;
  return rest;
}

export interface Context {
  /** Token sent by the caller, if any. */
  token: string | null;
  /** Makes ids and tokens. Passed in so the rules stay deterministic in tests. */
  newId: () => string;
  /** True when no host has been connected for a while. */
  hostAway?: boolean;
}

export interface Result {
  game: Game;
  /** Only set for the phone that just joined. */
  identity?: { playerId: string; token: string };
}

export function isHostToken(game: Game, token: string | null): boolean {
  if (token === null) return false;
  return token === game.hostToken || game.players.some((p) => p.host === true && p.token === token);
}

/** Applies one action and returns the next state. Throws GameError if it isn't allowed. */
export function applyAction(game: Game, action: Action, ctx: Context): Result {
  const isHost = isHostToken(game, ctx.token);
  const requireHost = () => {
    if (!isHost) throw new GameError("Only the host can do that.", 403);
  };
  const requirePhase = (...phases: Phase[]) => {
    if (!phases.includes(game.phase)) {
      throw new GameError("The game has moved on. Check the latest scores.", 409);
    }
  };
  const findPlayer = (id: unknown): Player => {
    const player = game.players.find((p) => p.id === id);
    if (!player) throw new GameError("That player is no longer in the game.", 404);
    return player;
  };
  const next = (changes: Partial<Game>): Game => ({
    ...game,
    ...changes,
    version: game.version + 1,
  });
  const withHost = (id: string, host: boolean) =>
    game.players.map((p) => (p.id === id ? { ...p, host } : p));
  const addPlayer = (input: unknown, token: string | null): Player => {
    requirePhase("lobby", "playing");
    if (game.players.length >= MAX_PLAYERS) {
      throw new GameError(`This game is full (${MAX_PLAYERS} players).`, 409);
    }
    return { id: ctx.newId(), name: cleanName(game, input), colour: nextColour(game), token };
  };

  switch (action.type) {
    case "join": {
      const token = ctx.newId();
      const player = addPlayer(action.name, token);
      return {
        game: next({ players: [...game.players, player] }),
        identity: { playerId: player.id, token },
      };
    }

    case "claim": {
      const player = findPlayer(action.playerId);
      if (player.token) {
        throw new GameError(`${player.name} has already joined on another phone.`, 409);
      }
      const token = ctx.newId();
      return {
        game: next({
          players: game.players.map((p) => (p.id === player.id ? { ...p, token } : p)),
        }),
        identity: { playerId: player.id, token },
      };
    }

    case "addPlayer": {
      requireHost();
      return { game: next({ players: [...game.players, addPlayer(action.name, null)] }) };
    }

    case "removePlayer": {
      requireHost();
      requirePhase("lobby", "playing");
      const { id } = findPlayer(action.playerId);
      if (game.phase === "playing" && game.players.length === 1) {
        throw new GameError("A game needs at least one player.");
      }
      return {
        game: next({
          players: game.players.filter((p) => p.id !== id),
          rounds: game.rounds.map((round) => omit(round, id)),
          entries: omit(game.entries, id),
        }),
      };
    }

    case "updateSettings": {
      requireHost();
      requirePhase("lobby");
      return { game: next({ settings: parseSettings(action.settings) }) };
    }

    case "start": {
      requireHost();
      requirePhase("lobby");
      if (game.players.length === 0) throw new GameError("Add a player first.");
      return { game: next({ phase: "playing", rounds: [], entries: {}, nextCode: undefined }) };
    }

    case "enterScore": {
      requirePhase("playing");
      const player = findPlayer(action.playerId);
      if (!isHost && (ctx.token === null || ctx.token !== player.token)) {
        throw new GameError("You can only enter your own score.", 403);
      }
      if (action.round !== game.rounds.length) {
        throw new GameError("That round has already been recorded.", 409);
      }
      if (action.score === null) return { game: next({ entries: omit(game.entries, player.id) }) };
      if (!isInt(action.score, -MAX_SCORE, MAX_SCORE)) {
        throw new GameError("Enter a whole number.");
      }
      return { game: next({ entries: { ...game.entries, [player.id]: action.score } }) };
    }

    case "recordRound": {
      requireHost();
      requirePhase("playing");
      // Stops a double tap from recording an empty round.
      if (action.round !== game.rounds.length) {
        throw new GameError("That round has already been recorded.", 409);
      }
      if (game.rounds.length >= MAX_ROUNDS) {
        throw new GameError(`A game can have up to ${MAX_ROUNDS} rounds.`);
      }
      const scores = Object.fromEntries(
        game.players.map(({ id }) => [id, game.entries[id] ?? 0]),
      );
      const recorded = next({
        rounds: [...game.rounds, scores],
        entries: {},
        nextCode: undefined,
      });
      return { game: { ...recorded, phase: isOver(recorded) ? "finished" : "playing" } };
    }

    case "undoRound": {
      requireHost();
      requirePhase("playing", "finished");
      const last = game.rounds.at(-1);
      if (!last || action.round !== game.rounds.length) {
        throw new GameError("That round has already been reopened.", 409);
      }
      return {
        game: next({
          phase: "playing",
          rounds: game.rounds.slice(0, -1),
          entries: last,
          nextCode: undefined,
        }),
      };
    }

    case "playAgain": {
      requireHost();
      requirePhase("finished");
      return { game: next({ phase: "lobby", rounds: [], entries: {}, nextCode: undefined }) };
    }

    case "setHost": {
      requireHost();
      const player = findPlayer(action.playerId);
      if (!player.token) throw new GameError(`${player.name} needs to join on their phone first.`);
      return { game: next({ players: withHost(player.id, action.host === true) }) };
    }

    case "takeOver": {
      const player = game.players.find((p) => p.token !== null && p.token === ctx.token);
      if (!player) throw new GameError("Join the game first.", 403);
      if (!ctx.hostAway) {
        throw new GameError("The host is still connected. Ask them to make you a host.", 409);
      }
      return { game: next({ players: withHost(player.id, true) }) };
    }

    case "followOn": {
      requireHost();
      if (!CODE_PATTERN.test(action.code) || action.code === game.code) {
        throw new GameError("That isn't a game code.");
      }
      return { game: next({ nextCode: action.code }) };
    }

    default:
      throw new GameError("Unknown action.");
  }
}
