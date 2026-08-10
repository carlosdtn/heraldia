"use client";

import dynamic from "next/dynamic";

import { useI18n } from "@/components/i18n/language-provider";
import type { GeographicPlace } from "@/lib/schemas/research";

import styles from "./emblem-page.module.css";

// page.tsx is a Server Component, and `ssr: false` in next/dynamic is only
// allowed from a Client Component boundary -- react-leaflet touches `window`
// at render time and crashes during SSR otherwise. This wrapper exists solely
// to hold that boundary.
function MapLoading() {
  const { t } = useI18n();
  return <div className={styles.mapLoading}>{t("loading.map")}</div>;
}

const OriginMapInner = dynamic(
  () => import("./origin-map-inner").then((module) => module.OriginMapInner),
  {
    ssr: false,
    loading: () => <MapLoading />,
  },
);

export function OriginMap({ region }: { region: GeographicPlace | null }) {
  if (!region?.coordinates) return null;
  return <OriginMapInner region={region} />;
}
