import "server-only";

import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

import { getEnv } from "@/lib/config/env";

export const TESTER_ACCESS_COOKIE = "__Host-heraldia-tester";
export const TESTER_ACCESS_TTL_SECONDS = 12 * 60 * 60;

const TOKEN_VERSION = "v1";
const TOKEN_CONTEXT = "heraldia-owner-tester-access";

function configuredSecret() {
  return getEnv().TESTER_ACCESS_SECRET ?? null;
}

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

function signature(payload: string, secret: string) {
  return createHmac("sha256", secret)
    .update(`${TOKEN_CONTEXT}:${payload}`)
    .digest("base64url");
}

function cookieValue(cookieHeader: string | null, name: string) {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

export function testerAccessIsConfigured() {
  return configuredSecret() !== null;
}

export function testerSecretMatches(candidate: string) {
  const secret = configuredSecret();
  if (!secret) return false;
  return timingSafeEqual(digest(candidate), digest(secret));
}

export function createTesterAccessToken(now = Date.now()) {
  const secret = configuredSecret();
  if (!secret) throw new Error("TESTER_ACCESS_NOT_CONFIGURED");
  const issuedAt = Math.floor(now / 1000);
  const payload = `${TOKEN_VERSION}.${issuedAt}.${randomBytes(18).toString("base64url")}`;
  return `${payload}.${signature(payload, secret)}`;
}

export function testerAccessTokenIsValid(token: string, now = Date.now()) {
  const secret = configuredSecret();
  if (!secret || token.length > 512) return false;
  const parts = token.split(".");
  if (parts.length !== 4) return false;
  const [version, issuedAtText, nonce, providedSignature] = parts;
  if (
    version !== TOKEN_VERSION ||
    !/^\d{10}$/.test(issuedAtText) ||
    !/^[A-Za-z0-9_-]{24}$/.test(nonce) ||
    !/^[A-Za-z0-9_-]{43}$/.test(providedSignature)
  ) {
    return false;
  }

  const issuedAt = Number(issuedAtText);
  const nowSeconds = Math.floor(now / 1000);
  if (
    !Number.isSafeInteger(issuedAt) ||
    issuedAt > nowSeconds + 60 ||
    nowSeconds - issuedAt > TESTER_ACCESS_TTL_SECONDS
  ) {
    return false;
  }

  const payload = `${version}.${issuedAtText}.${nonce}`;
  return timingSafeEqual(
    digest(providedSignature),
    digest(signature(payload, secret)),
  );
}

export function requestHasTesterAccess(request: Request) {
  const token = cookieValue(
    request.headers.get("cookie"),
    TESTER_ACCESS_COOKIE,
  );
  return token ? testerAccessTokenIsValid(token) : false;
}

export const testerAccessCookieOptions = {
  httpOnly: true,
  maxAge: TESTER_ACCESS_TTL_SECONDS,
  path: "/",
  sameSite: "strict" as const,
  secure: true,
};
