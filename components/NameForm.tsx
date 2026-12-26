"use client";

import { useRef, useState } from "react";
import type { Send } from "@/lib/client";
import { MAX_NAME } from "@/lib/game";

/** Name form shared by the host (adding players) and phones (joining). */
export function NameForm({
  label,
  button,
  type,
  send,
}: {
  label: string;
  button: string;
  type: "addPlayer" | "join";
  send: Send;
}) {
  const [name, setName] = useState("");
  const input = useRef<HTMLInputElement>(null);
  return (
    <form
      className="name-form"
      onSubmit={async (event) => {
        event.preventDefault();
        // Clear and refocus straight away, not after saving. Phones only keep the keyboard
        // open during the tap itself, and the next name may already be being typed.
        const entered = name;
        setName("");
        if (type === "addPlayer") input.current?.focus();
        if (!(await send({ type, name: entered }))) setName((current) => current || entered);
      }}
    >
      <label htmlFor={`name-${type}`}>{label}</label>
      <div>
        <input
          ref={input}
          id={`name-${type}`}
          value={name}
          required
          maxLength={MAX_NAME}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint={type === "addPlayer" ? "enter" : "go"}
          onChange={(event) => setName(event.target.value)}
        />
        {/* Pressing the button must not take focus from the name, or the keyboard closes. */}
        <button className="button" onMouseDown={(event) => event.preventDefault()}>
          {button}
        </button>
      </div>
    </form>
  );
}
