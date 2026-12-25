"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface Props {
  title: string;
  children?: ReactNode;
  action?: { label: string; onClick: () => void };
  closeLabel: string;
  onClose: () => void;
}

export function Dialog({ title, children, action, closeLabel, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={onClose}>
      <h2>{title}</h2>
      {children}
      <div className="dialog-actions">
        <button type="button" className="button button-outline" onClick={onClose}>
          {closeLabel}
        </button>
        {action && (
          <button
            type="button"
            className="button"
            onClick={() => {
              onClose();
              action.onClick();
            }}
          >
            {action.label}
          </button>
        )}
      </div>
    </dialog>
  );
}
