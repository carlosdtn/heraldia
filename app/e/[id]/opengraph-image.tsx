import { ImageResponse } from "next/og";

import { getEmblem, getEmblemImageBytes } from "@/lib/storage/emblem-store";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const FALLBACK_COLORS = ["#2e4636", "#6e2634"];

// Satori (the renderer behind ImageResponse) has no reliable support for
// `filter: blur()`, so the "blurred background" effect is approximated
// instead of computed: the emblem is echoed oversized and at low opacity
// behind a gradient built from its own palette, then the sharp emblem is
// centered on top. Same visual idea -- soft, colorful glow behind a crisp
// mark -- without depending on an unsupported CSS feature.
export default async function OpengraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [emblem, bytes] = await Promise.all([
    getEmblem(id),
    getEmblemImageBytes(id),
  ]);

  if (!emblem || !bytes) {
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
        position: "relative",
        alignItems: "center",
        justifyContent: "center",
        background: `linear-gradient(135deg, ${c1}, ${c2} 55%, ${c3})`,
        overflow: "hidden",
      }}
    >
      {/** biome-ignore lint/performance/noImgElement: satori (next/og) only renders img, not next/image */}
      <img
        src={dataUri}
        width={950}
        height={950}
        alt=""
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: "translate(-50%, -50%)",
          opacity: 0.22,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.35) 100%)",
        }}
      />
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 28,
        }}
      >
        {/** biome-ignore lint/performance/noImgElement: satori (next/og) only renders img, not next/image */}
        <img
          src={dataUri}
          width={380}
          height={380}
          alt=""
          style={{
            borderRadius: 8,
            boxShadow: "0 24px 60px rgba(0,0,0,0.4)",
          }}
        />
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
              color: "#f6f2e9",
              letterSpacing: 1,
            }}
          >
            {emblem.surname}
          </div>
          <div
            style={{
              fontSize: 20,
              color: "#f6f2e9",
              opacity: 0.75,
              letterSpacing: 4,
              textTransform: "uppercase",
            }}
          >
            Heraldia — one surname, a visual history
          </div>
        </div>
      </div>
    </div>,
    size,
  );
}
