import { ImageResponse } from "next/og";

import { getEmblem, getEmblemImageBytes } from "@/lib/storage/emblem-store";
import { emblemIdFromParam } from "@/lib/storage/emblem-url";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const FALLBACK_COLORS = ["#2e4636", "#6e2634"];

function fallbackImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: `linear-gradient(135deg, ${FALLBACK_COLORS[0]}, ${FALLBACK_COLORS[1]})`,
        fontFamily: "serif",
        fontSize: 64,
        color: "#f6f2e9",
        letterSpacing: 4,
      }}
    >
      HERALDIA
    </div>,
    size,
  );
}

export default async function OpengraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const emblemId = emblemIdFromParam(id);
  if (!emblemId) return fallbackImage();
  const [emblem, bytes] = await Promise.all([
    getEmblem(emblemId),
    getEmblemImageBytes(emblemId),
  ]);

  if (!emblem || !bytes) {
    return fallbackImage();
  }

  const dataUri = `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;
  const palette = emblem.visual_brief.colors.map((color) => color.hex);
  const [c1, c2, c3] = [
    palette[0] ?? FALLBACK_COLORS[0],
    palette[1] ?? FALLBACK_COLORS[1],
    palette[2] ?? palette[0] ?? FALLBACK_COLORS[0],
  ];

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 28,
        background: `linear-gradient(135deg, ${c1}, ${c2} 55%, ${c3})`,
      }}
    >
      {/** biome-ignore lint/performance/noImgElement: satori (next/og) only renders img, not next/image */}
      <img src={dataUri} width={380} height={380} alt="" />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 8,
        }}
      >
        <div
          style={{
            fontFamily: "serif",
            fontSize: 56,
            color: "#fff",
            letterSpacing: 1,
            // A solid gradient background can land light or dark depending on
            // the emblem's own palette, so contrast is guaranteed with a text
            // shadow rather than assuming white-on-dark.
            textShadow: "0 2px 18px rgba(0,0,0,0.6)",
          }}
        >
          {emblem.surname}
        </div>
        <div
          style={{
            fontSize: 20,
            color: "#fff",
            opacity: 0.85,
            letterSpacing: 4,
            textTransform: "uppercase",
            textShadow: "0 1px 10px rgba(0,0,0,0.6)",
          }}
        >
          Heraldia — one surname, a visual history
        </div>
      </div>
    </div>,
    size,
  );
}
