import type { Metadata } from "next";
import { headers } from "next/headers";
import { GameScreen } from "@/components/GameScreen";
import { publicOrigin } from "@/lib/origin";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Game ${(await params).code.toUpperCase()}`, robots: { index: false } };
}

export default async function GamePage({ params }: Props) {
  const code = (await params).code.toUpperCase();
  return <GameScreen key={code} code={code} joinUrl={`${publicOrigin(await headers())}/g/${code}`} />;
}
