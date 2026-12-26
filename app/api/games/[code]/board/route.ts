import { visitorId } from "@/lib/access";
import { toBoard } from "@/lib/board";
import { toPublic } from "@/lib/game";
import { respond } from "@/lib/http";
import { readGame } from "@/lib/store";

type Params = { params: Promise<{ code: string }> };

export async function GET(request: Request, { params }: Params) {
  return respond(async () => {
    const game = await readGame((await params).code.toUpperCase(), visitorId(request));
    const seen = new URL(request.url).searchParams.get("version");
    if (seen === String(game.version)) return new Response(null, { status: 204 });
    return Response.json(toBoard(toPublic(game)));
  });
}
