import { countryCodeToFlag } from "@/lib/geography/country-flag";

import styles from "./country-flag.module.css";

export function CountryFlag({
  countryCode,
  label,
}: {
  countryCode: string | null | undefined;
  label: string;
}) {
  const flag = countryCodeToFlag(countryCode);
  if (!flag) return null;

  return (
    <span className={styles.flag} role="img" aria-label={label} title={label}>
      {flag}
    </span>
  );
}
