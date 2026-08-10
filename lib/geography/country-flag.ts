const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/;

export function countryCodeToFlag(countryCode: string | null | undefined) {
  const normalized = countryCode?.trim().toUpperCase();
  if (!normalized || !COUNTRY_CODE_PATTERN.test(normalized)) return null;

  return [...normalized]
    .map((letter) => String.fromCodePoint(127397 + letter.charCodeAt(0)))
    .join("");
}
