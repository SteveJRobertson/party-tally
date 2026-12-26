import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/games/[code]/route";
import { POST } from "@/app/api/games/route";

const PASSCODE = "correct horse";
let address = 0;

// Each test comes from its own network, so guesses don't carry over.
beforeEach(() => {
  address++;
  vi.stubEnv("HOST_PASSCODE", PASSCODE);
});
afterEach(() => vi.unstubAllEnvs());

const headers = (cookie?: string) => ({
  "x-forwarded-for": `10.0.0.${address}`,
  ...(cookie ? { cookie } : {}),
});
const create = (passcode?: string, cookie?: string) =>
  POST(
    new Request("http://test/api/games", {
      method: "POST",
      headers: headers(cookie),
      body: JSON.stringify({ direction: "up", target: 10, winner: "highest", passcode }),
    }),
  );
const open = (code: string) =>
  GET(new Request(`http://test/api/games/${code}`, { headers: headers() }), {
    params: Promise.resolve({ code }),
  });
const cookieFrom = (response: Response) => response.headers.get("set-cookie")!.split(";")[0]!;

it("needs the passcode to create a game", async () => {
  expect((await create()).status).toBe(401);
  expect((await create("wrong")).status).toBe(401);
  expect((await create(` ${PASSCODE} `)).status).toBe(201);
});

it("remembers a browser until the passcode changes", async () => {
  const first = await create(PASSCODE);
  const cookie = cookieFrom(first);
  expect(first.headers.get("set-cookie")).toContain("HttpOnly");
  expect(cookie).not.toContain("horse");
  expect((await create(undefined, cookie)).status).toBe(201);
  expect((await create(undefined, "party-tally-host=made-up")).status).toBe(401);
  vi.stubEnv("HOST_PASSCODE", "something new");
  expect((await create(undefined, cookie)).status).toBe(401);
});

it("lets guests open a game without the passcode", async () => {
  const { game } = (await (await create(PASSCODE)).json()) as { game: { code: string } };
  expect((await open(game.code)).status).toBe(200);
});

it("stops passcode guessing, even once the guess is right", async () => {
  for (let i = 0; i < 10; i++) expect((await create(`guess ${i}`)).status).toBe(401);
  expect((await create(PASSCODE)).status).toBe(429);
  address += 100;
  expect((await create(PASSCODE)).status).toBe(201);
});

it("stops game code guessing, even once the guess is right", async () => {
  const { game } = (await (await create(PASSCODE)).json()) as { game: { code: string } };
  for (let i = 0; i < 50; i++) expect((await open("AAAA")).status).toBe(404);
  expect((await open(game.code)).status).toBe(429);
});

it("lets anyone create a game when no passcode is set", async () => {
  vi.stubEnv("HOST_PASSCODE", "");
  expect((await create()).status).toBe(201);
});
