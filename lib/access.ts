import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { GameError } from "./game";
import { countGuess, guessesUsedUp } from "./store";

const COOKIE = "party-tally-host";
const COOKIE_SECONDS = 60 * 60 * 24 * 365;

const digest = (text: string) => createHash("sha256").update(text).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

/** Proof that a browser has entered the passcode. Changing the passcode makes old ones useless. */
const passFor = (passcode: string) => createHmac("sha256", passcode).update(COOKIE).digest("hex");

function cookie(request: Request): string | null {
  const pairs = (request.headers.get("cookie") ?? "").split("; ");
  return pairs.find((pair) => pair.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? null;
}

/** Identifies where guesses come from. Hashed, so no addresses are stored. */
export function visitorId(request: Request): string {
  const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  // One home or phone has a whole block of IPv6 addresses, which share the first four groups.
  const network = address.includes(":") ? address.split(":").slice(0, 4).join(":") : address;
  return digest(network).toString("hex").slice(0, 24);
}

/**
 * Allows a request to create a game, or throws. Returns the cookie to set, if any.
 * With no HOST_PASSCODE set, anyone can create games.
 */
export async function checkHostPasscode(request: Request, entered: unknown): Promise<string | null> {
  const passcode = process.env.HOST_PASSCODE?.trim();
  if (!passcode) return null;

  const pass = passFor(passcode);
  const existing = cookie(request);
  if (existing && same(existing, pass)) return null;

  if (typeof entered !== "string" || !entered.trim()) {
    throw new GameError("Enter the host passcode to create a game.", 401);
  }
  const visitor = visitorId(request);
  if (await guessesUsedUp("passcode", visitor)) {
    throw new GameError("Too many wrong passcodes. Try again in 15 minutes.", 429);
  }
  if (!same(entered.trim(), passcode)) {
    await countGuess("passcode", visitor);
    throw new GameError("That’s not the host passcode. Check it and try again.", 401);
  }
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=${pass}; Path=/api/games; Max-Age=${COOKIE_SECONDS}; HttpOnly; SameSite=Lax${secure}`;
}
