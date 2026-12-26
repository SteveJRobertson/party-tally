import { visitorId } from "@/lib/access";
import { bearerToken, respond } from "@/lib/http";
import { markHostPresent } from "@/lib/store";

type Params = { params: Promise<{ code: string }> };

/** Hosts call this now and then, so players can take over only when every host has gone. */
export async function POST(request: Request, { params }: Params) {
  return respond(async () => {
    await markHostPresent((await params).code.toUpperCase(), bearerToken(request), visitorId(request));
    return new Response(null, { status: 204 });
  });
}
