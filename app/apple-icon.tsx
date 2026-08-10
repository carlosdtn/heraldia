import { ImageResponse } from "next/og";

// iOS home-screen icons must be raster, so the shield is rendered at build
// time instead of shipping a hand-maintained PNG next to app/icon.svg.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const shield = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="M12 10h40v30c0 12-8 19-20 24-12-5-20-12-20-24V10Z" fill="#2e4636" stroke="#a98c4b" stroke-width="4"/>
  <path d="M24 22v22M40 22v22M24 32h16" fill="none" stroke="#f1eada" stroke-width="6" stroke-linecap="square"/>
</svg>`;

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f6f2e9",
      }}
    >
      {/** biome-ignore lint/performance/noImgElement: satori only renders img */}
      <img
        width={148}
        height={148}
        alt=""
        src={`data:image/svg+xml;base64,${Buffer.from(shield).toString("base64")}`}
      />
    </div>,
    size,
  );
}
