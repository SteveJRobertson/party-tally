"use client";

import { useEffect, useRef, useState } from "react";

const clean = (text: string) => text.replace(/\D/g, "").slice(0, 5);

interface Props {
  label: string;
  value: number | null;
  onChange: (score: number | null) => void;
  /** Report every keystroke rather than waiting for the field to lose focus. */
  live?: boolean;
}

/** A whole-number field with its own minus button, because phone number pads don't have one. */
export function ScoreInput({ label, value, onChange, live }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [digits, setDigits] = useState("");
  const [negative, setNegative] = useState(false);
  const reported = useRef(value);

  // Show scores sent from another phone, unless this field is being edited.
  useEffect(() => {
    if (!live && document.activeElement === input.current) return;
    if (live && value === reported.current && value !== null && digits !== "") return;
    reported.current = value;
    setDigits(value === null ? "" : String(Math.abs(value)));
    if (value !== null) setNegative(value < 0);
  }, [value]);

  const report = (nextDigits: string, nextNegative: boolean) => {
    const score = nextDigits === "" ? null : Number(nextDigits) * (nextNegative ? -1 : 1) || 0;
    if (score === reported.current) return;
    reported.current = score;
    onChange(score);
  };

  return (
    <div className="score-input">
      <button
        type="button"
        aria-label={`Minus score for ${label}`}
        aria-pressed={negative}
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => {
          setNegative(!negative);
          if (live || document.activeElement !== input.current) report(digits, !negative);
        }}
      >
        {negative ? "−" : "+"}
      </button>
      <input
        ref={input}
        aria-label={`Score this round for ${label}`}
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="done"
        value={digits}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          const typedMinus = event.target.value.includes("-");
          const next = clean(event.target.value);
          setDigits(next);
          if (typedMinus) setNegative(true);
          if (live) report(next, negative || typedMinus);
        }}
        onBlur={() => report(digits, negative)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !live) event.currentTarget.blur();
        }}
      />
    </div>
  );
}
