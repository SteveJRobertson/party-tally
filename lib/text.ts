import type { Settings } from "./game";

export function joinNames(names: string[]): string {
  if (names.length < 2) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

export function describeRules({ direction, target, winner }: Settings): string {
  if (direction === "up") {
    return winner === "highest" ? `First to ${target} wins` : `Ends at ${target}, lowest score wins`;
  }
  return winner === "lowest"
    ? `From ${target}, first to zero wins`
    : `From ${target}, ends when someone hits zero`;
}

export function ordinal(n: number) {
  const suffix = { one: "st", two: "nd", few: "rd", other: "th" } as Record<string, string>;
  return `${n}${suffix[new Intl.PluralRules("en", { type: "ordinal" }).select(n)]}`;
}
