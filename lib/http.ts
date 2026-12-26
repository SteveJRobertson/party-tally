import { GameError } from "./game";

/** Runs a route handler and turns GameErrors into readable JSON errors. */
export async function respond(handler: () => Promise<Response>): Promise<Response> {
  try {
    const response = await handler();
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    if (error instanceof GameError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return Response.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}

export function bearerToken(request: Request): string | null {
  return request.headers.get("authorization")?.replace(/^Bearer /, "") || null;
}

export async function readBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 2_000) throw new GameError("Request too large.", 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new GameError("Invalid request.");
  }
  if (typeof body !== "object" || body === null) throw new GameError("Invalid request.");
  return body;
}
