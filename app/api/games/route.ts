import { checkHostPasscode } from "@/lib/access";
import { parseSettings, toPublic } from "@/lib/game";
import { readBody, respond } from "@/lib/http";
import { newGame, updateGame } from "@/lib/store";

interface Body {
  passcode?: unknown;
  previous?: { code?: unknown; token?: unknown };
}

export async function POST(request: Request) {
  return respond(async () => {
    const body = (await readBody(request)) as Body;
    const settings = parseSettings(body);
    const cookie = await checkHostPasscode(request, body.passcode);
    const game = await newGame(settings);
    const { code, token } = body.previous ?? {};
    if (typeof code === "string" && typeof token === "string") {
      // Points the host's last game at this one. It may have expired, or not be theirs, and that's fine.
      await updateGame(code, { type: "followOn", code: game.code }, token, null).catch(() => {});
    }
    return Response.json(
      { game: toPublic(game), hostToken: game.hostToken },
      { status: 201, headers: cookie ? { "Set-Cookie": cookie } : {} },
    );
  });
}
