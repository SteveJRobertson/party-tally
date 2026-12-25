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
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <form
      className="name-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        if (await send({ type, name })) setName("");
        setBusy(false);
        input.current?.focus();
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
          enterKeyHint="done"
          onChange={(event) => setName(event.target.value)}
        />
        <button className="button" disabled={busy}>
          {button}
        </button>
      </div>
    </form>
  );
}
