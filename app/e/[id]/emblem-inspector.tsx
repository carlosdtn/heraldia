"use client";

import { useEffect, useRef, useState } from "react";

import styles from "./emblem-page.module.css";

const TEXTURE_SIZE = 1024;

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("EMBLEM_TEXTURE_LOAD_FAILED"));
    image.src = src;
  });
}

function sampleBorderColor(image: HTMLImageElement, fallback: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return fallback;

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const borderWidth = 6;
  let red = 0;
  let green = 0;
  let blue = 0;
  let count = 0;

  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      if (
        x >= borderWidth &&
        x < canvas.width - borderWidth &&
        y >= borderWidth &&
        y < canvas.height - borderWidth
      ) {
        continue;
      }

      const offset = (y * canvas.width + x) * 4;
      if (pixels[offset + 3] < 32) continue;
      red += pixels[offset];
      green += pixels[offset + 1];
      blue += pixels[offset + 2];
      count += 1;
    }
  }

  if (!count) return fallback;
  return `rgb(${Math.round(red / count)} ${Math.round(green / count)} ${Math.round(blue / count)})`;
}

function createBackCanvas(color: string, surname: string, backLabel: string) {
  const canvas = document.createElement("canvas");
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const context = canvas.getContext("2d");
  if (!context) return canvas;

  context.fillStyle = color;
  context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);

  const shade = context.createRadialGradient(512, 390, 40, 512, 512, 720);
  shade.addColorStop(0, "rgba(255, 255, 255, 0.16)");
  shade.addColorStop(0.55, "rgba(255, 255, 255, 0.02)");
  shade.addColorStop(1, "rgba(0, 0, 0, 0.28)");
  context.fillStyle = shade;
  context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);

  const pixel = context.getImageData(512, 512, 1, 1).data;
  const luminance =
    (0.2126 * pixel[0] + 0.7152 * pixel[1] + 0.0722 * pixel[2]) / 255;
  const ink =
    luminance > 0.52 ? "rgba(35, 31, 25, 0.82)" : "rgba(255, 250, 238, 0.88)";
  const faintInk =
    luminance > 0.52 ? "rgba(35, 31, 25, 0.34)" : "rgba(255, 250, 238, 0.38)";

  context.strokeStyle = faintInk;
  context.lineWidth = 4;
  context.strokeRect(60, 60, 904, 904);
  context.lineWidth = 1;
  context.strokeRect(78, 78, 868, 868);

  context.beginPath();
  context.arc(512, 444, 174, 0, Math.PI * 2);
  context.strokeStyle = faintInk;
  context.lineWidth = 3;
  context.stroke();

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = ink;
  context.font = "500 72px Georgia, serif";
  context.fillText("HERALDIA", 512, 420);

  context.fillStyle = faintInk;
  context.font = "500 25px Arial, sans-serif";
  context.letterSpacing = "8px";
  context.fillText(backLabel.toLocaleUpperCase(), 512, 500);

  context.fillStyle = ink;
  context.font = "italic 48px Georgia, serif";
  const surnameCharacters = [...surname];
  const displaySurname =
    surnameCharacters.length > 24
      ? `${surnameCharacters.slice(0, 23).join("")}…`
      : surname;
  context.fillText(displaySurname, 512, 686);

  return canvas;
}

type Props = {
  backLabel: string;
  fallbackEdgeColor: string;
  imageAlt: string;
  imageUrl: string;
  interactionLabel: string;
  interactionHint: string;
  surname: string;
};

export function EmblemInspector({
  backLabel,
  fallbackEdgeColor,
  imageAlt,
  imageUrl,
  interactionLabel,
  interactionHint,
  surname,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (!canvas || !frame) return;
    const activeCanvas: HTMLCanvasElement = canvas;
    const activeFrame: HTMLDivElement = frame;

    let cancelled = false;
    let cleanup: (() => void) | undefined;

    async function setup() {
      try {
        const [THREE, image] = await Promise.all([
          import("./three-runtime"),
          loadImage(imageUrl),
        ]);
        if (cancelled) return;

        const renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          canvas: activeCanvas,
          powerPreference: "high-performance",
        });
        renderer.setClearColor(0x000000, 0);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
        camera.position.set(0, 0, 6.15);

        const sampledColor = sampleBorderColor(image, fallbackEdgeColor);
        const frontTexture = new THREE.Texture(image);
        frontTexture.colorSpace = THREE.SRGBColorSpace;
        frontTexture.anisotropy = Math.min(
          8,
          renderer.capabilities.getMaxAnisotropy(),
        );
        frontTexture.needsUpdate = true;

        const backTexture = new THREE.CanvasTexture(
          createBackCanvas(sampledColor, surname, backLabel),
        );
        backTexture.colorSpace = THREE.SRGBColorSpace;
        backTexture.anisotropy = frontTexture.anisotropy;

        const edgeMaterial = new THREE.MeshStandardMaterial({
          color: sampledColor,
          metalness: 0.28,
          roughness: 0.5,
        });
        const frontMaterial = new THREE.MeshStandardMaterial({
          map: frontTexture,
          metalness: 0.04,
          roughness: 0.42,
        });
        const backMaterial = new THREE.MeshStandardMaterial({
          map: backTexture,
          metalness: 0.12,
          roughness: 0.5,
        });
        const materials = [
          edgeMaterial,
          edgeMaterial,
          edgeMaterial,
          edgeMaterial,
          frontMaterial,
          backMaterial,
        ];
        const geometry = new THREE.RoundedBoxGeometry(3.2, 3.2, 0.2, 5, 0.08);
        const emblem = new THREE.Mesh(geometry, materials);
        emblem.rotation.set(-0.09, -0.24, 0.015);
        scene.add(emblem);

        scene.add(new THREE.HemisphereLight(0xfff7e5, 0x17221b, 2.3));
        const keyLight = new THREE.DirectionalLight(0xfff3d6, 3.7);
        keyLight.position.set(-3, 4, 5);
        scene.add(keyLight);
        const rimLight = new THREE.DirectionalLight(0xd8e6ff, 2.2);
        rimLight.position.set(4, -1, -4);
        scene.add(rimLight);

        const reducedMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        let targetX = emblem.rotation.x;
        let targetY = emblem.rotation.y;
        let dragging = false;
        let pointerX = 0;
        let pointerY = 0;
        let lastInteraction = performance.now();
        let animationFrame = 0;
        let visible = true;

        const resize = () => {
          const { width, height } = activeFrame.getBoundingClientRect();
          if (!width || !height) return;
          renderer.setSize(width, height, false);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
        };
        const resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(activeFrame);
        const visibilityObserver = new IntersectionObserver(([entry]) => {
          visible = entry?.isIntersecting ?? true;
        });
        visibilityObserver.observe(activeFrame);
        resize();

        const onPointerDown = (event: PointerEvent) => {
          dragging = true;
          pointerX = event.clientX;
          pointerY = event.clientY;
          lastInteraction = performance.now();
          activeCanvas.setPointerCapture(event.pointerId);
          activeCanvas.classList.add(styles.inspectCanvasDragging);
        };
        const onPointerMove = (event: PointerEvent) => {
          if (!dragging) return;
          targetY += (event.clientX - pointerX) * 0.012;
          targetX = THREE.MathUtils.clamp(
            targetX + (event.clientY - pointerY) * 0.009,
            -0.7,
            0.7,
          );
          pointerX = event.clientX;
          pointerY = event.clientY;
          lastInteraction = performance.now();
        };
        const endPointer = (event: PointerEvent) => {
          dragging = false;
          if (activeCanvas.hasPointerCapture(event.pointerId)) {
            activeCanvas.releasePointerCapture(event.pointerId);
          }
          activeCanvas.classList.remove(styles.inspectCanvasDragging);
        };
        const onKeyDown = (event: KeyboardEvent) => {
          const step = event.shiftKey ? 0.35 : 0.16;
          if (event.key === "ArrowLeft") targetY -= step;
          else if (event.key === "ArrowRight") targetY += step;
          else if (event.key === "ArrowUp") {
            targetX = Math.max(-0.7, targetX - step);
          } else if (event.key === "ArrowDown") {
            targetX = Math.min(0.7, targetX + step);
          } else if (event.key === "Escape") {
            targetX = -0.09;
            targetY = -0.24;
          } else return;
          event.preventDefault();
          lastInteraction = performance.now();
        };

        activeCanvas.addEventListener("pointerdown", onPointerDown);
        activeCanvas.addEventListener("pointermove", onPointerMove);
        activeCanvas.addEventListener("pointerup", endPointer);
        activeCanvas.addEventListener("pointercancel", endPointer);
        activeCanvas.addEventListener("keydown", onKeyDown);

        const clock = new THREE.Clock();
        const render = () => {
          animationFrame = window.requestAnimationFrame(render);
          if (document.hidden || !visible) return;
          const delta = Math.min(clock.getDelta(), 0.05);
          if (
            !reducedMotion &&
            !dragging &&
            performance.now() - lastInteraction > 1800
          ) {
            targetY += delta * 0.16;
          }
          emblem.rotation.x += (targetX - emblem.rotation.x) * 0.09;
          emblem.rotation.y += (targetY - emblem.rotation.y) * 0.09;
          renderer.render(scene, camera);
        };
        render();
        setReady(true);

        cleanup = () => {
          window.cancelAnimationFrame(animationFrame);
          resizeObserver.disconnect();
          visibilityObserver.disconnect();
          activeCanvas.removeEventListener("pointerdown", onPointerDown);
          activeCanvas.removeEventListener("pointermove", onPointerMove);
          activeCanvas.removeEventListener("pointerup", endPointer);
          activeCanvas.removeEventListener("pointercancel", endPointer);
          activeCanvas.removeEventListener("keydown", onKeyDown);
          geometry.dispose();
          frontTexture.dispose();
          backTexture.dispose();
          edgeMaterial.dispose();
          frontMaterial.dispose();
          backMaterial.dispose();
          renderer.dispose();
          renderer.forceContextLoss();
        };
      } catch {
        if (!cancelled) setReady(false);
      }
    }

    void setup();
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [backLabel, fallbackEdgeColor, imageUrl, surname]);

  return (
    <div className={styles.inspectFrame} ref={frameRef}>
      {/* biome-ignore lint/performance/noImgElement: the same private API image powers the dynamic scene background */}
      <img
        aria-hidden="true"
        className={styles.inspectBackdrop}
        src={imageUrl}
        alt=""
      />
      <span className={styles.inspectVeil} aria-hidden="true" />
      {/* biome-ignore lint/performance/noImgElement: immediate accessible fallback while the optional WebGL viewer loads */}
      <img
        aria-hidden={ready}
        className={`${styles.inspectFallback} ${ready ? styles.inspectFallbackHidden : ""}`}
        src={imageUrl}
        alt={imageAlt}
      />
      <canvas
        aria-hidden={!ready}
        aria-label={`${interactionLabel}. ${interactionHint}`}
        className={`${styles.inspectCanvas} ${ready ? styles.inspectCanvasReady : ""}`}
        ref={canvasRef}
        role="img"
        tabIndex={ready ? 0 : -1}
      />
      {ready ? (
        <span className={styles.inspectHint}>{interactionHint}</span>
      ) : null}
    </div>
  );
}
