import { readFileSync } from "node:fs";
import { parse } from "acorn";
import { expect, it } from "vitest";
import { toBoard } from "@/lib/board";
import { createGame, toPublic, type Game } from "@/lib/game";

const html = readFileSync(new URL("../public/tv.html", import.meta.url), "utf8");

it("keeps the TV script to JavaScript a 2019 TV can run", () => {
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1]!;
  expect(() => parse(script, { ecmaVersion: 2017 })).not.toThrow();
});

it("keeps the TV styles to CSS a 2019 TV can run", () => {
  const css = /<style>([\s\S]*?)<\/style>/.exec(html)![1]!;
  expect(css).not.toMatch(/clamp\(|min\(|max\(|color-mix|inset:|gap:|:has\(|:focus-visible|dvh|(?<!-)aspect-ratio:/);
});

const player = (id: string, colour: number) => ({ id, name: id, colour, token: "secret" });
const game = (changes: Partial<Game>): Game => ({
  ...createGame("TEST", "host", { direction: "up", target: 50, winner: "highest" }),
  players: [player("Ann", 0), player("Ben", 1)],
  phase: "playing",
  ...changes,
});
const board = (changes: Partial<Game>) => toBoard(toPublic(game(changes)));

it("shows who has entered a score, without showing the score", () => {
  const { title, subtitle, rows } = board({ rounds: [{ Ann: 5, Ben: 10 }], entries: { Ann: 33 } });
  expect([title, subtitle]).toEqual(["Round 2", "Waiting for Ben"]);
  expect(rows.map((r) => [r.name, r.note, r.total])).toEqual([["Ben", "1st", 10], ["Ann", "Score in", 5]]);
  expect(JSON.stringify(rows)).not.toContain("33");
});

it("announces the winner", () => {
  const { title, subtitle } = board({ phase: "finished", rounds: [{ Ann: 51, Ben: 51 }] });
  expect([title, subtitle]).toEqual(["Ann and Ben tie!", "Finished on 51 after 1 round"]);
});
