import { parseSettings, toPublic } from "@/lib/game";
import { readBody, respond } from "@/lib/http";
import { newGame } from "@/lib/store";

export async function POST(request: Request) {
  return respond(async () => {
    const game = await newGame(parseSettings(await readBody(request)));
    return Response.json({ game: toPublic(game), hostToken: game.hostToken }, { status: 201 });
  });
}
