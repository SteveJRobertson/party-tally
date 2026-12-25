import type { CSSProperties, ReactNode } from "react";
import type { PublicPlayer, Settings } from "@/lib/game";

const COLOURS = ["#ff8266", "#ffc53d", "#74c3ff", "#ff9fce", "#b9dc5a", "#bda7ff", "#58dcc5", "#efc795"];
export const colourOf = (player: { colour: number }) => COLOURS[player.colour % COLOURS.length]!;

interface Props {
  player: PublicPlayer;
  total: number;
  settings: Settings;
  note?: ReactNode;
  children?: ReactNode;
  large?: boolean;
}

/** One player's stripe. Its fill grows towards the target, or drains towards zero. */
export function Band({ player, total, settings, note, children, large }: Props) {
  const progress = Math.min(1, Math.max(0, total / settings.target));
  return (
    <li
      className={large ? "band band-large" : "band"}
      style={{ "--colour": colourOf(player), "--progress": progress } as CSSProperties}
    >
      <div className="band-inner">
        <div className="band-name">
          <strong>{player.name}</strong>
          {note && <span>{note}</span>}
        </div>
        <span className="band-total">
          <span className="sr-only">Total </span>
          {total}
        </span>
        {children}
      </div>
    </li>
  );
}
