import { toPublic, type Action } from "@/lib/game";
import { readBody, respond } from "@/lib/http";
import { readGame, updateGame } from "@/lib/store";

type Params = { params: Promise<{ code: string }> };

export async function GET(request: Request, { params }: Params) {
  return respond(async () => {
    const game = await readGame((await params).code.toUpperCase());
    const seen = new URL(request.url).searchParams.get("version");
    if (seen === String(game.version)) return new Response(null, { status: 204 });
    return Response.json({ game: toPublic(game) });
  });
}

export async function POST(request: Request, { params }: Params) {
  return respond(async () => {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "") || null;
    const action = (await readBody(request)) as Action;
    const { game, identity } = await updateGame((await params).code.toUpperCase(), action, token);
    return Response.json({ game: toPublic(game), identity });
  });
}
