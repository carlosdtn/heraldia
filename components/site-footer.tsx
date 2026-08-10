import Image from "next/image";

import type { Locale } from "@/lib/i18n/messages";
import { withLocale } from "@/lib/i18n/url";

import styles from "./site-footer.module.css";

type Props = {
  builtBy: string;
  collaboration: string;
  locale: Locale;
  privacy: string;
};

export function SiteFooter({ builtBy, collaboration, locale, privacy }: Props) {
  return (
    <footer className={styles.siteFooter} id="site-footer">
      <span>{builtBy}</span>
      <a
        className={styles.brandCredit}
        href="https://www.carlostarmeno.com/"
        target="_blank"
        rel="noreferrer"
      >
        <Image
          className={styles.personalMark}
          src="/brands/carlos-tarmeno-mark.svg"
          alt=""
          width={12}
          height={14}
        />
        Carlos Tarmeno
      </a>
      <span className={styles.footerSeparator} aria-hidden="true">
        ·
      </span>
      <span>{collaboration}</span>
      <a
        className={styles.brandCredit}
        href="https://crafter.run/"
        target="_blank"
        rel="noreferrer"
      >
        <Image
          className={styles.crafterMark}
          src="/brands/crafter-station-mark.svg"
          alt=""
          width={14}
          height={14}
        />
        Crafter Station
      </a>
      <span className={styles.footerSeparator} aria-hidden="true">
        ·
      </span>
      <a href={withLocale("/privacy", locale)}>{privacy}</a>
    </footer>
  );
}
