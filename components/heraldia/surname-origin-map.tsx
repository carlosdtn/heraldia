"use client";

import { useMemo, useState } from "react";

import { useI18n } from "@/components/i18n/language-provider";
import { CountryFlag } from "@/components/ui/country-flag";
import {
  MapBounds,
  MapControls,
  MapFocus,
  MapInteractionHint,
  MapMarker,
  ShadcnMap,
} from "@/components/ui/map";
import type { ResearchItem } from "@/lib/schemas/generation";

import styles from "./heraldia.module.css";

type FulfilledResearch = Extract<ResearchItem, { status: "fulfilled" }>;

type MapPoint = {
  surname: string;
  label: string;
  position: [number, number];
  confidence: string;
  country: string | null;
  countryCode: string | null;
};

function placeLabel(item: FulfilledResearch) {
  const place = item.research.probableOrigin.value;
  return [
    place?.locality,
    place?.provinceOrDepartment,
    place?.region,
    place?.country,
  ]
    .filter(Boolean)
    .join(", ");
}

export function SurnameOriginMap({ items }: { items: FulfilledResearch[] }) {
  const { t } = useI18n();
  const points = useMemo(
    () =>
      items.flatMap<MapPoint>((item) => {
        const coordinates = item.research.probableOrigin.value?.coordinates;
        if (!coordinates) return [];
        return [
          {
            surname: item.surname,
            label: placeLabel(item),
            position: [coordinates.latitude, coordinates.longitude],
            confidence: item.research.probableOrigin.confidence,
            country: item.research.probableOrigin.value?.country ?? null,
            countryCode:
              item.research.probableOrigin.value?.countryCode ?? null,
          },
        ];
      }),
    [items],
  );
  const positions = useMemo(
    () => points.map((point) => point.position),
    [points],
  );
  const [activeSurname, setActiveSurname] = useState(points[0]?.surname);
  const active =
    points.find((point) => point.surname === activeSurname) ?? points[0];

  if (points.length === 0) return null;

  return (
    <section className={styles.originMapSection} aria-label={t("map.aria")}>
      <div className={styles.originMapHeading}>
        <div>
          <span className={styles.eyebrowBurgundy}>{t("map.context")}</span>
          <h3>{t("map.title")}</h3>
          <p>{t("map.disclaimer")}</p>
        </div>
        <div className={styles.mapTabs}>
          {points.map((point) => (
            <button
              key={point.surname}
              type="button"
              aria-pressed={active?.surname === point.surname}
              onClick={() => setActiveSurname(point.surname)}
            >
              <span className={styles.mapTabDot} />
              {point.surname}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.mapFrame}>
        <div className={styles.mapCorner} />
        <ShadcnMap
          center={active?.position ?? points[0].position}
          zoom={points.length > 1 ? 3 : 6}
        >
          <MapBounds points={positions} />
          <MapFocus point={active?.position} />
          <MapControls />
          {points.map((point) => (
            <MapMarker
              key={point.surname}
              position={point.position}
              active={active?.surname === point.surname}
              label={point.surname}
            >
              <div className={styles.mapPopup}>
                <span className={styles.mapPopupSurname}>{point.surname}</span>
                <strong>
                  <CountryFlag
                    countryCode={point.countryCode}
                    label={t("country.flag", {
                      country: point.country ?? t("common.notEstablished"),
                    })}
                  />
                  {point.label}
                </strong>
                <small>
                  {t("map.approximate", {
                    confidence: t(
                      point.confidence === "high"
                        ? "confidence.high"
                        : point.confidence === "medium"
                          ? "confidence.medium"
                          : point.confidence === "low"
                            ? "confidence.low"
                            : "confidence.unknown",
                    ).toLocaleLowerCase(),
                  })}
                </small>
              </div>
            </MapMarker>
          ))}
        </ShadcnMap>
        <MapInteractionHint />
      </div>
      <div className={styles.mapLegend}>
        {points.map((point) => (
          <button
            key={point.surname}
            type="button"
            onClick={() => setActiveSurname(point.surname)}
          >
            <span className={styles.mapLegendSurname}>{point.surname}</span>
            <strong>
              <CountryFlag
                countryCode={point.countryCode}
                label={t("country.flag", {
                  country: point.country ?? t("common.notEstablished"),
                })}
              />
              {point.label}
            </strong>
          </button>
        ))}
      </div>
    </section>
  );
}
