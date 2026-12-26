import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  parseSettings,
  standings,
  toPublic,
  totalFor,
  type Action,
  type Game,
  type Settings,
} from "@/lib/game";

const HOST = "host-token";
let ids = 0;
const act = (game: Game, action: Action, token: string | null = HOST) =>
  applyAction(game, action, { token, newId: () => `id-${++ids}` });

function setup(settings: Settings, ...names: string[]) {
  let game = createGame("TEST", HOST, settings);
  for (const name of names) game = act(game, { type: "addPlayer", name }).game;
  return act(game, { type: "start" }).game;
}

function playRound(game: Game, ...scores: (number | null)[]) {
  const round = game.rounds.length;
  scores.forEach((score, i) => {
    game = act(game, { type: "enterScore", playerId: game.players[i]!.id, round, score }).game;
  });
  return act(game, { type: "recordRound", round }).game;
}

const up: Settings = { direction: "up", target: 50, winner: "highest" };
const down: Settings = { direction: "down", target: 50, winner: "lowest" };
const result = (game: Game) => standings(game).map((s) => [s.player.name, s.total, s.rank]);

describe("counting up", () => {
  it("adds rounds and ends when somebody reaches the target", () => {
    let game = playRound(setup(up, "Ann", "Ben"), 20, 30);
    expect(game.phase).toBe("playing");
    game = playRound(game, 30, 10);
    expect(game.phase).toBe("finished");
    expect(result(game)).toEqual([["Ann", 50, 1], ["Ben", 40, 2]]);
  });

  it("lets everyone finish the round, so the highest total wins", () => {
    const game = playRound(setup(up, "Ann", "Ben"), 50, 60);
    expect(result(game)[0]).toEqual(["Ben", 60, 1]);
  });

  it("can be won by the lowest score", () => {
    const game = playRound(setup({ ...up, winner: "lowest" }, "Ann", "Ben"), 50, 4);
    expect(game.phase).toBe("finished");
    expect(result(game)[0]).toEqual(["Ben", 4, 1]);
  });
});

describe("counting down", () => {
  it("starts at the target and ends at zero", () => {
    let game = playRound(setup(down, "Ann", "Ben"), 20, 10);
    expect(result(game)).toEqual([["Ann", 30, 1], ["Ben", 40, 2]]);
    game = playRound(game, 30, 10);
    expect(game.phase).toBe("finished");
    expect(result(game)[0]).toEqual(["Ann", 0, 1]);
  });

  it("stops at zero and shares the win when two players get there together", () => {
    const game = playRound(setup(down, "Ann", "Ben", "Cat"), 70, 50, 10);
    expect(result(game)).toEqual([["Ann", 0, 1], ["Ben", 0, 1], ["Cat", 40, 3]]);
  });
});

describe("rounds", () => {
  it("counts missing scores as zero and allows negative ones", () => {
    const game = playRound(setup(up, "Ann", "Ben"), null, -5);
    expect(result(game)).toEqual([["Ann", 0, 1], ["Ben", -5, 2]]);
  });

  it("reopens the last round with its scores, even after the game ends", () => {
    let game = playRound(setup(up, "Ann"), 99);
    game = act(game, { type: "undoRound", round: 1 }).game;
    expect(game.phase).toBe("playing");
    expect(Object.values(game.entries)).toEqual([99]);
    expect(totalFor(game, game.players[0]!.id)).toBe(0);
  });

  it("rejects a second tap on record and a late score", () => {
    const game = playRound(setup(up, "Ann"), 5);
    expect(() => act(game, { type: "recordRound", round: 0 })).toThrow(/already been recorded/);
    expect(() =>
      act(game, { type: "enterScore", playerId: game.players[0]!.id, round: 0, score: 1 }),
    ).toThrow(/already been recorded/);
  });
});

describe("players", () => {
  it("lets a phone enter only its own score", () => {
    let game = setup(up, "Ann");
    const joined = act(game, { type: "join", name: "Ben" }, null);
    game = joined.game;
    const { playerId, token } = joined.identity!;
    const enter = (id: string): Action => ({ type: "enterScore", playerId: id, round: 0, score: 7 });
    expect(act(game, enter(playerId), token).game.entries[playerId]).toBe(7);
    expect(() => act(game, enter(game.players[0]!.id), token)).toThrow(/own score/);
    expect(() => act(game, enter(game.players[0]!.id), null)).toThrow(/own score/);
    expect(() => act(game, { type: "recordRound", round: 0 }, token)).toThrow(/Only the host/);
  });

  it("lets one phone take over a player the host added", () => {
    const game = setup(up, "Gran");
    const claimed = act(game, { type: "claim", playerId: game.players[0]!.id }, null);
    expect(claimed.identity?.playerId).toBe(game.players[0]!.id);
    expect(() =>
      act(claimed.game, { type: "claim", playerId: game.players[0]!.id }, null),
    ).toThrow(/already joined/);
  });

  it("refuses duplicate and empty names", () => {
    const game = setup(up, "Ann");
    expect(() => act(game, { type: "join", name: " ann " }, null)).toThrow(/already playing/);
    expect(() => act(game, { type: "join", name: "  " }, null)).toThrow(/Enter a name/);
  });

  it("never exposes tokens", () => {
    const game = act(createGame("TEST", HOST, up), { type: "join", name: "Ann" }, null);
    const sent = JSON.stringify(toPublic(game.game));
    expect(sent).not.toContain(HOST);
    expect(sent).not.toContain(game.identity!.token);
  });
});

it("plays again with the same players", () => {
  const game = act(playRound(setup(up, "Ann", "Ben"), 50, 1), { type: "playAgain" }).game;
  expect([game.phase, game.players.length, game.rounds.length]).toEqual(["lobby", 2, 0]);
});

it("rejects bad settings", () => {
  for (const target of [0, -1, 1.5, "100", undefined]) {
    expect(() => parseSettings({ ...up, target })).toThrow(/whole number/);
  }
});

describe("hosts", () => {
  const joined = () => {
    const { game, identity } = act(setup(up, "Ann"), { type: "join", name: "Ben" }, null);
    return { game, ben: identity! };
  };
  const record: Action = { type: "recordRound", round: 0 };

  it("lets a host share and withdraw hosting", () => {
    const { game, ben } = joined();
    const shared = act(game, { type: "setHost", playerId: ben.playerId, host: true }).game;
    expect(act(shared, record, ben.token).game.rounds).toHaveLength(1);
    expect(act(shared, record).game.rounds).toHaveLength(1);
    const withdrawn = act(shared, { type: "setHost", playerId: ben.playerId, host: false }).game;
    expect(() => act(withdrawn, record, ben.token)).toThrow(/Only the host/);
  });

  it("doesn't let players promote themselves, or hosts be players without a phone", () => {
    const { game, ben } = joined();
    const promote: Action = { type: "setHost", playerId: ben.playerId, host: true };
    expect(() => act(game, promote, ben.token)).toThrow(/Only the host/);
    expect(() => act(game, { ...promote, playerId: game.players[0]!.id })).toThrow(/join on their phone/);
  });

  it("lets a player take over only while the host is away", () => {
    const { game, ben } = joined();
    const takeOver = (token: string | null, hostAway: boolean) =>
      applyAction(game, { type: "takeOver" }, { token, hostAway, newId: () => "x" }).game;
    expect(() => takeOver(ben.token, false)).toThrow(/still connected/);
    expect(() => takeOver("stranger", true)).toThrow(/Join the game/);
    expect(() => takeOver(null, true)).toThrow(/Join the game/);
    expect(act(takeOver(ben.token, true), record, ben.token).game.rounds).toHaveLength(1);
  });

  it("points a finished game at the next one until it is played again", () => {
    const finished = playRound(setup(up, "Ann"), 50);
    const linked = act(finished, { type: "followOn", code: "NEXT" }).game;
    expect(linked.nextCode).toBe("NEXT");
    expect(act(linked, { type: "playAgain" }).game.nextCode).toBeUndefined();
    expect(() => act(finished, { type: "followOn", code: "TEST" })).toThrow(/game code/);
    expect(() => act(finished, { type: "followOn", code: "NEXT" }, "stranger")).toThrow(/Only the host/);
  });
});
