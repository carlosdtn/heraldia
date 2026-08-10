import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const shield = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 184">
  <path d="M14 12h132v91c0 35-26 57-66 69-40-12-66-34-66-69V12Z" fill="#2e4636" stroke="#a98c4b" stroke-width="8"/>
  <path d="M31 31h98v67c0 25-17 41-49 53-32-12-49-28-49-53V31Z" fill="none" stroke="#f1eada" stroke-opacity=".28" stroke-width="3"/>
  <path d="M48 49v72M112 49v72M48 84h64" fill="none" stroke="#6e2634" stroke-width="15"/>
  <circle cx="80" cy="20" r="5" fill="#a98c4b"/>
</svg>`;

export default function OpenGraphImage() {
  const logo = `data:image/svg+xml,${encodeURIComponent(shield)}`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 68,
        padding: "80px 96px",
        background: "linear-gradient(135deg, #f8f3e8 0%, #e8ddc8 100%)",
      }}
    >
      {/** biome-ignore lint/performance/noImgElement: next/og renders standard img elements */}
      <img src={logo} width={250} height={288} alt="" />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          color: "#2e4636",
        }}
      >
        <div
          style={{
            fontFamily: "serif",
            fontSize: 100,
            lineHeight: 1,
            letterSpacing: -2,
          }}
        >
          Heraldia
        </div>
        <div
          style={{
            width: 420,
            height: 2,
            margin: "26px 0",
            background: "#a98c4b",
          }}
        />
        <div
          style={{
            fontSize: 31,
            lineHeight: 1.35,
            color: "#6e2634",
          }}
        >
          One surname. A visual history.
        </div>
      </div>
    </div>,
    size,
  );
}
