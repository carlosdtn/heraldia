"use client";

import { useState } from "react";

import { useI18n } from "@/components/i18n/language-provider";
import { surnameSlug } from "@/lib/schemas/input";

import styles from "./emblem-page.module.css";
import { panoramaSceneFromEntropy } from "./emblem-scenes";
import { extractEmblemSilhouette } from "./emblem-silhouette";

type Status = "idle" | "copied" | "error";

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("DOWNLOAD_IMAGE_LOAD_FAILED"));
    image.src = src;
  });
}

function downloadUrl(url: string, filename: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}

function stableEntropy(value: string) {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createTransparentEmblem(image: HTMLImageElement) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return image;
  context.drawImage(image, 0, 0, size, size);
  const pixels = context.getImageData(0, 0, size, size);
  const silhouette = extractEmblemSilhouette(pixels.data, size, size);
  if (!silhouette) return image;

  const mask = context.createImageData(size, size);
  for (let index = 0; index < silhouette.length; index += 1) {
    const offset = index * 4;
    mask.data[offset] = 255;
    mask.data[offset + 1] = 255;
    mask.data[offset + 2] = 255;
    mask.data[offset + 3] = silhouette[index];
  }
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = size;
  maskCanvas.height = size;
  maskCanvas.getContext("2d")?.putImageData(mask, 0, 0);
  context.globalCompositeOperation = "destination-in";
  context.drawImage(maskCanvas, 0, 0);
  context.globalCompositeOperation = "source-over";
  return canvas;
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const input = document.createElement("textarea");
    input.value = value;
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.append(input);
    input.select();
    const copied = document.execCommand("copy");
    input.remove();
    if (!copied) throw new Error("COPY_FAILED");
  }
}

export function ShareActions({
  emblemId,
  imageUrl,
  surname,
  url,
}: {
  emblemId: string;
  imageUrl: string;
  surname: string;
  url: string;
}) {
  const { t } = useI18n();
  const [status, setStatus] = useState<Status>("idle");
  const filename = `heraldia-${surnameSlug(surname)}`;

  async function downloadPng() {
    setStatus("idle");
    try {
      const response = await fetch(imageUrl);
      if (!response.ok) throw new Error("DOWNLOAD_FAILED");
      const objectUrl = URL.createObjectURL(await response.blob());
      downloadUrl(objectUrl, `${filename}.png`);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      setStatus("error");
    }
  }

  async function downloadWithBackground() {
    setStatus("idle");
    try {
      const [emblem, panorama] = await Promise.all([
        loadImage(imageUrl),
        loadImage(panoramaSceneFromEntropy(stableEntropy(emblemId))),
      ]);
      const canvas = document.createElement("canvas");
      canvas.width = 1600;
      canvas.height = 1600;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("DOWNLOAD_CANVAS_UNAVAILABLE");

      context.filter = "blur(34px) brightness(62%) saturate(78%)";
      context.drawImage(panorama, -80, -80, 1760, 1760);
      context.filter = "none";
      const vignette = context.createRadialGradient(
        800,
        690,
        200,
        800,
        800,
        980,
      );
      vignette.addColorStop(0, "rgba(255, 248, 226, 0.08)");
      vignette.addColorStop(1, "rgba(8, 12, 10, 0.7)");
      context.fillStyle = vignette;
      context.fillRect(0, 0, 1600, 1600);

      const emblemSize = 1120;
      const transparentEmblem = createTransparentEmblem(emblem);
      context.filter = "drop-shadow(0 36px 38px rgba(0, 0, 0, 0.48))";
      context.drawImage(transparentEmblem, 240, 150, emblemSize, emblemSize);
      context.filter = "none";
      context.fillStyle = "rgba(255, 250, 239, 0.9)";
      context.textAlign = "center";
      context.font = "600 34px Georgia, serif";
      context.fillText(surname, 800, 1375);
      context.font = "22px Arial, sans-serif";
      context.letterSpacing = "8px";
      context.fillText("HERALDIA", 800, 1430);

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (result) =>
            result ? resolve(result) : reject(new Error("DOWNLOAD_FAILED")),
          "image/png",
        ),
      );
      const objectUrl = URL.createObjectURL(blob);
      downloadUrl(objectUrl, `${filename}-fondo.png`);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      setStatus("error");
    }
  }

  async function copy() {
    try {
      await copyText(url);
      setStatus("copied");
      window.setTimeout(() => setStatus("idle"), 2500);
    } catch {
      setStatus("error");
    }
  }

  return (
    <>
      <div className={styles.actions}>
        <button
          className={styles.primaryButton}
          type="button"
          onClick={downloadPng}
        >
          {t("emblem.downloadPng")}
        </button>
        <button
          className={styles.secondaryButton}
          type="button"
          onClick={downloadWithBackground}
        >
          {t("emblem.downloadBackground")}
        </button>
        <button className={styles.secondaryButton} type="button" onClick={copy}>
          {status === "copied" ? t("emblem.copied") : t("emblem.copy")}
        </button>
      </div>
      {status === "error" ? (
        <p className={styles.actionError}>{t("emblem.actionFailed")}</p>
      ) : null}
    </>
  );
}
