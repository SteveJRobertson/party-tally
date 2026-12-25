import { QRCodeSVG } from "qrcode.react";

export function JoinCode({ url, code }: { url: string; code: string }) {
  return (
    <div className="join-code">
      <QRCodeSVG value={url} size={512} marginSize={3} bgColor="#f3faf6" fgColor="#0f2620" title="QR code to join the game" />
      <p>
        Scan to join, or go to <span>{url.replace(/^https?:\/\//, "").replace(/\/g\/.*/, "")}</span> and
        enter
      </p>
      <strong aria-label={code.split("").join(" ")}>{code}</strong>
    </div>
  );
}
