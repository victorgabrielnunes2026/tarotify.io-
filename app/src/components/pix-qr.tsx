"use client";
import { useEffect, useRef, useState } from "react";

// The original bank payload is already visible to the authenticated order owner.
// Rendering on the device keeps PNG compression off the Workers CPU budget.
export function PixQR({
  payload,
  number,
}: {
  payload: string;
  number: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    import("qrcode")
      .then(async (module) => {
        if (!active || !canvas.current) return;
        await module.default.toCanvas(canvas.current, payload, {
          width: 300,
          margin: 3,
          errorCorrectionLevel: "M",
        });
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [payload]);
  return (
    <div>
      <canvas
        ref={canvas}
        width={300}
        height={300}
        className="pix-qr"
        role="img"
        aria-label={`QR Code Pix do pedido ${number}`}
      />
      {error && (
        <p role="alert">
          Não foi possível exibir o QR. Use o Pix Copia e Cola abaixo.
        </p>
      )}
      <noscript>
        Ative o JavaScript para visualizar o QR ou use o Pix Copia e Cola.
      </noscript>
    </div>
  );
}
