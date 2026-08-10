"use client";

import {
  MapBounds,
  MapControls,
  MapMarker,
  ShadcnMap,
} from "@/components/ui/map";
import type { GeographicPlace } from "@/lib/schemas/research";

import styles from "./emblem-page.module.css";

function placeLabel(region: GeographicPlace) {
  return [
    region.locality,
    region.provinceOrDepartment,
    region.region,
    region.country,
  ]
    .filter(Boolean)
    .join(", ");
}

export function OriginMapInner({ region }: { region: GeographicPlace }) {
  const coordinates = region.coordinates;
  if (!coordinates) return null;
  const position: [number, number] = [
    coordinates.latitude,
    coordinates.longitude,
  ];

  return (
    <div className={styles.mapFrame}>
      <ShadcnMap center={position} zoom={6}>
        <MapBounds points={[position]} />
        <MapControls />
        <MapMarker position={position} active>
          <strong>{placeLabel(region)}</strong>
        </MapMarker>
      </ShadcnMap>
    </div>
  );
}
