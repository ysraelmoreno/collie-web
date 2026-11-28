import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

const font = (file: string) =>
  fs.readFileSync(path.join(process.cwd(), "src/assets/fonts", file));

/** Site Open Graph card: ink background, logo, mono eyebrow, the page title. */
export function ogCard({ eyebrow, title }: { eyebrow: string; title: string }) {
  const size = title.length > 60 ? 64 : title.length > 36 ? 76 : 92;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        background: "#15171C",
        color: "#F4F2ED",
        fontFamily: "Manrope",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <svg width="64" height="64" viewBox="0 0 200 200">
          <path
            d="M145.3 54.7 A64 64 0 1 0 145.3 145.3"
            fill="none"
            stroke="#F4F2ED"
            strokeWidth="18"
            strokeLinecap="round"
          />
          <circle cx="92" cy="82" r="11" fill="#F4F2ED" />
          <circle cx="120" cy="100" r="11" fill="#F4F2ED" />
          <circle cx="92" cy="118" r="11" fill="#F4F2ED" />
          <circle cx="145.3" cy="54.7" r="16" fill="#6E9BFF" />
        </svg>
        <div style={{ fontSize: 48, fontWeight: 800, letterSpacing: -1.5 }}>
          collie
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div
          style={{
            fontFamily: "DM Mono",
            fontSize: 26,
            letterSpacing: 4,
            color: "#6E9BFF",
          }}
        >
          {eyebrow}
        </div>
        <div
          style={{
            fontSize: size,
            fontWeight: 800,
            lineHeight: 1.05,
            letterSpacing: -2.5,
          }}
        >
          {title}
        </div>
      </div>
      <div
        style={{
          fontFamily: "DM Mono",
          fontSize: 24,
          color: "#8C95B8",
        }}
      >
        github.com/ysraelmoreno/collie
      </div>
    </div>,
    {
      ...OG_SIZE,
      fonts: [
        { name: "Manrope", data: font("Manrope-500.ttf"), weight: 500 },
        { name: "Manrope", data: font("Manrope-800.ttf"), weight: 800 },
        { name: "DM Mono", data: font("DMMono-Regular.ttf"), weight: 400 },
      ],
    },
  );
}
