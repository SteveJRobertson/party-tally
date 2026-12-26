"use client";

import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { Dialog } from "./Dialog";

/** A private link that gives another phone full host controls. */
export function HostLink({ url }: { url: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  return (
    <>
      <button type="button" className="link" onClick={() => setOpen(true)}>
        Run this game from another phone
      </button>
      {open && (
        <Dialog
          title="Private host link"
          closeLabel="Close"
          onClose={() => {
            setOpen(false);
            setCopied(null);
          }}
        >
          <p>
            Scan this with another phone, or send yourself the link as a backup. Anyone who has it can run the
            game and change any score.
          </p>
          <div className="host-qr">
            <QRCodeSVG value={url} size={512} marginSize={3} bgColor="#f3faf6" fgColor="#0f2620" title="QR code for the private host link" />
          </div>
          <button
            type="button"
            className="button button-wide"
            onClick={() =>
              navigator.clipboard.writeText(url).then(
                () => setCopied("yes"),
                () => setCopied("failed"),
              )
            }
          >
            Copy host link
          </button>
          <p role="status">
            {copied === "yes" && "Copied. Paste it somewhere only you can see."}
            {copied === "failed" && "Your browser blocked copying. Scan the code instead."}
          </p>
        </Dialog>
      )}
    </>
  );
}
