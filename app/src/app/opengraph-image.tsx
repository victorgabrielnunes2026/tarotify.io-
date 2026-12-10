import { ImageResponse } from "next/og";
export const runtime = "nodejs";
export const alt = "Tarotify — A sabedoria dos arcanos, conectada a você.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function OG() {
  return new ImageResponse(
    <div
      style={{
        background: "#190d2d",
        display: "flex",
        width: "100%",
        height: "100%",
        padding: "70px",
        color: "#f8f4ff",
        flexDirection: "column",
        justifyContent: "center",
        border: "12px solid #b89b64",
      }}
    >
      <div
        style={{
          display: "flex",
          fontSize: 28,
          letterSpacing: 10,
          color: "#d5b77b",
          marginBottom: 45,
        }}
      >
        ☽ TAROTIFY
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 70,
          lineHeight: 1.15,
          maxWidth: 900,
        }}
      >
        O universo tem uma mensagem para você.
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 25,
          color: "#b996df",
          marginTop: 40,
        }}
      >
        A sabedoria dos arcanos, conectada a você.
      </div>
    </div>,
    size,
  );
}
