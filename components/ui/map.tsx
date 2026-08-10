"use client";

import type { LatLngBoundsExpression, LatLngExpression } from "leaflet";
import { divIcon } from "leaflet";
import { MapPin, Maximize2, Minus, Plus } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";

import { useI18n } from "@/components/i18n/language-provider";

import styles from "./map.module.css";

const TILE_URL = "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png";
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

type MapProps = {
  center: LatLngExpression;
  zoom?: number;
  children: ReactNode;
  className?: string;
};

export function ShadcnMap({
  center,
  zoom = 4,
  children,
  className = "",
}: MapProps) {
  return (
    <MapContainer
      center={center}
      zoom={zoom}
      scrollWheelZoom
      zoomControl={false}
      className={`${styles.map} ${className}`}
    >
      <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
      {children}
    </MapContainer>
  );
}

export function MapMarker({
  position,
  children,
  active = false,
  label,
}: {
  position: LatLngExpression;
  children: ReactNode;
  active?: boolean;
  label: string;
}) {
  const icon = useMemo(
    () =>
      divIcon({
        className: styles.markerIcon,
        html: `<span class="${styles.markerSeal} ${active ? styles.markerSealActive : ""}" aria-hidden="true"><span>H</span></span>`,
        iconSize: [44, 52],
        iconAnchor: [22, 48],
        popupAnchor: [0, -43],
      }),
    [active],
  );
  return (
    <Marker position={position} icon={icon} title={label} alt={label}>
      <Popup className={styles.popup}>{children}</Popup>
    </Marker>
  );
}

export function MapInteractionHint() {
  const { t } = useI18n();
  return (
    <p className={styles.hint}>
      <MapPin aria-hidden="true" size={16} />
      {t("map.hint")}
    </p>
  );
}

export function MapBounds({ points }: { points: LatLngExpression[] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.flyTo(points[0] as LatLngExpression, 6, { duration: 1.2 });
      return;
    }
    map.fitBounds(points as LatLngBoundsExpression, {
      animate: true,
      duration: 1.2,
      maxZoom: 6,
      padding: [40, 40],
    });
  }, [map, points]);
  return null;
}

export function MapFocus({ point }: { point?: LatLngExpression }) {
  const map = useMap();
  const previousPoint = useRef<LatLngExpression | undefined>(undefined);
  useEffect(() => {
    if (!point || previousPoint.current === point) return;
    previousPoint.current = point;
    map.flyTo(point, 7, { duration: 1.15 });
  }, [map, point]);
  return null;
}

export function MapControls() {
  const { t } = useI18n();
  const map = useMap();
  const [fullscreen, setFullscreen] = useState(false);
  return (
    <div className={styles.controls}>
      <button
        type="button"
        aria-label={t("map.zoomIn")}
        onClick={() => map.zoomIn()}
      >
        <Plus aria-hidden="true" size={16} />
      </button>
      <button
        type="button"
        aria-label={t("map.zoomOut")}
        onClick={() => map.zoomOut()}
      >
        <Minus aria-hidden="true" size={16} />
      </button>
      <button
        type="button"
        aria-label={fullscreen ? t("map.exitFullscreen") : t("map.fullscreen")}
        onClick={() => {
          const container = map.getContainer();
          if (document.fullscreenElement) {
            void document.exitFullscreen();
            setFullscreen(false);
          } else {
            void container.requestFullscreen();
            setFullscreen(true);
          }
        }}
      >
        <Maximize2 aria-hidden="true" size={15} />
      </button>
    </div>
  );
}
