import { renderSVG } from "uqr";
import { CODE_PATTERN } from "@/lib/game";
import { publicOrigin } from "@/lib/origin";

type Params = { params: Promise<{ code: string }> };

/** The join code as a picture, for the TV page. */
export async function GET(request: Request, { params }: Params) {
  const code = (await params).code.toUpperCase();
  if (!CODE_PATTERN.test(code)) return new Response(null, { status: 404 });
  const svg = renderSVG(`${publicOrigin(request.headers)}/g/${code}`, {
    border: 3,
    whiteColor: "#f3faf6",
    blackColor: "#0f2620",
  });
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" },
  });
}
