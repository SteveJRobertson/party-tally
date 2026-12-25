"use client";

import { useId } from "react";
import { MAX_SCORE, type Direction, type Settings, type Winner } from "@/lib/game";

export interface Draft {
  direction: Direction;
  target: string;
  winner: Winner;
}

export const defaultDraft: Draft = { direction: "up", target: "100", winner: "highest" };
export const toSettings = (draft: Draft): Settings => ({ ...draft, target: Number(draft.target) });
export const toDraft = (settings: Settings): Draft => ({ ...settings, target: String(settings.target) });

const DIRECTIONS: { value: Direction; title: string; hint: string }[] = [
  { value: "up", title: "Count up", hint: "Start at zero, race to a target" },
  { value: "down", title: "Count down", hint: "Start high, race to zero" },
];

export function SettingsFields({ draft, onChange }: { draft: Draft; onChange: (draft: Draft) => void }) {
  const id = useId();
  const up = draft.direction === "up";
  return (
    <>
      <fieldset className="directions">
        <legend className="sr-only">Scoring</legend>
        {DIRECTIONS.map(({ value, title, hint }) => (
          <label key={value} className={`direction direction-${value}`}>
            <input
              type="radio"
              name={`${id}-direction`}
              checked={draft.direction === value}
              onChange={() =>
                onChange({ ...draft, direction: value, winner: value === "up" ? "highest" : "lowest" })
              }
            />
            <strong>{title}</strong>
            <span>{hint}</span>
          </label>
        ))}
      </fieldset>

      <div className="field target">
        <label htmlFor={`${id}-target`}>{up ? "Winning score" : "Starting score"}</label>
        <input
          id={`${id}-target`}
          inputMode="numeric"
          autoComplete="off"
          required
          pattern="0*[1-9][0-9]*"
          title={`A whole number from 1 to ${MAX_SCORE}`}
          value={draft.target}
          onFocus={(event) => event.target.select()}
          onChange={(event) =>
            onChange({ ...draft, target: event.target.value.replace(/\D/g, "").slice(0, 5) })
          }
        />
      </div>

      <fieldset className="field winner">
        <legend>When someone reaches {up ? draft.target || "it" : "zero"}</legend>
        {(["highest", "lowest"] as const).map((value) => (
          <label key={value}>
            <input
              type="radio"
              name={`${id}-winner`}
              checked={draft.winner === value}
              onChange={() => onChange({ ...draft, winner: value })}
            />
            {value === "highest" ? "Highest score wins" : "Lowest score wins"}
          </label>
        ))}
      </fieldset>
    </>
  );
}
