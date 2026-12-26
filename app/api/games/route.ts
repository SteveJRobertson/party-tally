import { parseSettings, toPublic } from "@/lib/game";
import { readBody, respond } from "@/lib/http";
import { newGame, updateGame } from "@/lib/store";

export async function POST(request: Request) {
  return respond(async () => {
    const body = (await readBody(request)) as { previous?: { code?: unknown; token?: unknown } };
    const game = await newGame(parseSettings(body));
    const { code, token } = body.previous ?? {};
    if (typeof code === "string" && typeof token === "string") {
      // Points the host's last game at this one. It may have expired, or not be theirs, and that's fine.
      await updateGame(code, { type: "followOn", code: game.code }, token).catch(() => {});
    }
    return Response.json({ game: toPublic(game), hostToken: game.hostToken }, { status: 201 });
  });
}
