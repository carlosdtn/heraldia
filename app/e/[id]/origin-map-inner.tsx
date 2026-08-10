"use client";

import { useI18n } from "@/components/i18n/language-provider";
import { CountryFlag } from "@/components/ui/country-flag";
import {
  MapBounds,
  MapControls,
  MapInteractionHint,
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
  const { t } = useI18n();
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
        <MapMarker position={position} active label={placeLabel(region)}>
          <strong>
            <CountryFlag
              countryCode={region.countryCode}
              label={t("country.flag", {
                country: region.country ?? t("common.notEstablished"),
              })}
            />
            {placeLabel(region)}
          </strong>
        </MapMarker>
      </ShadcnMap>
      <MapInteractionHint />
    </div>
  );
}
