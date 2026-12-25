import type { Metadata } from "next";
import { headers } from "next/headers";
import { GameScreen } from "@/components/GameScreen";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Game ${(await params).code.toUpperCase()}`, robots: { index: false } };
}

/** The address players scan. */
async function origin(): Promise<string> {
  // Vercel's per-deployment addresses can sit behind a login, so always share the public one.
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

export default async function GamePage({ params }: Props) {
  const code = (await params).code.toUpperCase();
  return <GameScreen code={code} joinUrl={`${await origin()}/g/${code}`} />;
}
