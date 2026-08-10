"use client";

import { useEffect, useRef, useState } from "react";

import type { VisualBrief } from "@/lib/schemas/visual-brief";
import {
  CAMERA_ZOOM_STEP,
  clampCameraDistance,
  DEFAULT_CAMERA_DISTANCE,
  DEFAULT_FRONT_ROTATION,
  frontOrbitAt,
} from "./emblem-motion";
import styles from "./emblem-page.module.css";
import { panoramaSceneFromEntropy } from "./emblem-scenes";
import { extractEmblemSilhouette } from "./emblem-silhouette";

const TEXTURE_SIZE = 1024;
const MASK_SIZE = 256;
const EMBLEM_SIZE = 3.2;
const EMBLEM_DEPTH = 0.22;

type ThreeRuntime = typeof import("./three-runtime");
type EmblemType = VisualBrief["emblemType"];
type SceneControls = {
  rotateBy: (radians: number) => void;
  zoomBy: (distance: number) => void;
};
type Silhouette = {
  canvas: HTMLCanvasElement;
  pixels: Uint8ClampedArray;
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("EMBLEM_TEXTURE_LOAD_FAILED"));
    image.src = src;
  });
}

function drawFallbackSilhouette(
  context: CanvasRenderingContext2D,
  emblemType: EmblemType,
) {
  const size = MASK_SIZE;
  context.fillStyle = "#ffffff";
  context.beginPath();

  if (emblemType === "seal" || emblemType === "medallion") {
    context.arc(size / 2, size / 2, size * 0.41, 0, Math.PI * 2);
  } else if (emblemType === "geometric-emblem") {
    context.moveTo(size * 0.5, size * 0.08);
    context.lineTo(size * 0.86, size * 0.28);
    context.lineTo(size * 0.86, size * 0.72);
    context.lineTo(size * 0.5, size * 0.92);
    context.lineTo(size * 0.14, size * 0.72);
    context.lineTo(size * 0.14, size * 0.28);
    context.closePath();
  } else if (emblemType === "textile-emblem") {
    context.moveTo(size * 0.17, size * 0.12);
    context.lineTo(size * 0.83, size * 0.12);
    context.lineTo(size * 0.83, size * 0.83);
    context.lineTo(size * 0.67, size * 0.73);
    context.lineTo(size * 0.5, size * 0.91);
    context.lineTo(size * 0.33, size * 0.73);
    context.lineTo(size * 0.17, size * 0.83);
    context.closePath();
  } else if (emblemType === "modern-family-mark") {
    context.moveTo(size * 0.5, size * 0.08);
    context.quadraticCurveTo(
      size * 0.72,
      size * 0.14,
      size * 0.88,
      size * 0.32,
    );
    context.quadraticCurveTo(size * 0.94, size * 0.5, size * 0.88, size * 0.68);
    context.quadraticCurveTo(size * 0.72, size * 0.86, size * 0.5, size * 0.92);
    context.quadraticCurveTo(
      size * 0.28,
      size * 0.86,
      size * 0.12,
      size * 0.68,
    );
    context.quadraticCurveTo(size * 0.06, size * 0.5, size * 0.12, size * 0.32);
    context.quadraticCurveTo(size * 0.28, size * 0.14, size * 0.5, size * 0.08);
    context.closePath();
  } else {
    context.moveTo(size * 0.5, size * 0.07);
    context.bezierCurveTo(
      size * 0.68,
      size * 0.14,
      size * 0.78,
      size * 0.13,
      size * 0.88,
      size * 0.12,
    );
    context.lineTo(size * 0.85, size * 0.56);
    context.bezierCurveTo(
      size * 0.82,
      size * 0.76,
      size * 0.68,
      size * 0.88,
      size * 0.5,
      size * 0.96,
    );
    context.bezierCurveTo(
      size * 0.32,
      size * 0.88,
      size * 0.18,
      size * 0.76,
      size * 0.15,
      size * 0.56,
    );
    context.lineTo(size * 0.12, size * 0.12);
    context.bezierCurveTo(
      size * 0.22,
      size * 0.13,
      size * 0.32,
      size * 0.14,
      size * 0.5,
      size * 0.07,
    );
    context.closePath();
  }

  context.fill();
}

function createSilhouette(image: HTMLImageElement, emblemType: EmblemType) {
  const source = document.createElement("canvas");
  source.width = MASK_SIZE;
  source.height = MASK_SIZE;
  const sourceContext = source.getContext("2d", { willReadFrequently: true });
  if (!sourceContext) throw new Error("EMBLEM_MASK_CONTEXT_UNAVAILABLE");
  sourceContext.drawImage(image, 0, 0, MASK_SIZE, MASK_SIZE);
  const sourcePixels = sourceContext.getImageData(
    0,
    0,
    MASK_SIZE,
    MASK_SIZE,
  ).data;
  const extracted = extractEmblemSilhouette(sourcePixels, MASK_SIZE, MASK_SIZE);

  const canvas = document.createElement("canvas");
  canvas.width = MASK_SIZE;
  canvas.height = MASK_SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("EMBLEM_MASK_CONTEXT_UNAVAILABLE");

  if (extracted) {
    const imageData = context.createImageData(MASK_SIZE, MASK_SIZE);
    for (let index = 0; index < extracted.length; index += 1) {
      const offset = index * 4;
      imageData.data[offset] = 255;
      imageData.data[offset + 1] = 255;
      imageData.data[offset + 2] = 255;
      imageData.data[offset + 3] = extracted[index];
    }
    context.putImageData(imageData, 0, 0);
  } else {
    drawFallbackSilhouette(context, emblemType);
  }

  return {
    canvas,
    pixels: context.getImageData(0, 0, MASK_SIZE, MASK_SIZE).data,
  } satisfies Silhouette;
}

function createFrontCanvas(image: HTMLImageElement, mask: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const context = canvas.getContext("2d");
  if (!context) return canvas;

  context.drawImage(image, 0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  context.globalCompositeOperation = "destination-in";
  context.drawImage(mask, 0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  context.globalCompositeOperation = "source-over";
  return canvas;
}

function sampleSilhouetteEdgeColor(
  image: HTMLImageElement,
  silhouette: Silhouette,
  fallback: string,
) {
  const canvas = document.createElement("canvas");
  canvas.width = MASK_SIZE;
  canvas.height = MASK_SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return fallback;
  context.drawImage(image, 0, 0, MASK_SIZE, MASK_SIZE);
  const imagePixels = context.getImageData(0, 0, MASK_SIZE, MASK_SIZE).data;
  let red = 0;
  let green = 0;
  let blue = 0;
  let count = 0;

  const isVisible = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= MASK_SIZE || y >= MASK_SIZE) return false;
    return silhouette.pixels[(y * MASK_SIZE + x) * 4 + 3] > 80;
  };

  for (let y = 0; y < MASK_SIZE; y += 1) {
    for (let x = 0; x < MASK_SIZE; x += 1) {
      if (!isVisible(x, y)) continue;
      if (
        isVisible(x - 1, y) &&
        isVisible(x + 1, y) &&
        isVisible(x, y - 1) &&
        isVisible(x, y + 1)
      ) {
        continue;
      }
      const offset = (y * MASK_SIZE + x) * 4;
      if (imagePixels[offset + 3] < 32) continue;
      red += imagePixels[offset];
      green += imagePixels[offset + 1];
      blue += imagePixels[offset + 2];
      count += 1;
    }
  }

  if (!count) return fallback;
  return `rgb(${Math.round(red / count)} ${Math.round(green / count)} ${Math.round(blue / count)})`;
}

function createBackCanvas(
  color: string,
  surname: string,
  backLabel: string,
  mask: HTMLCanvasElement,
) {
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

  context.globalCompositeOperation = "destination-in";
  context.drawImage(mask, 0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  context.globalCompositeOperation = "source-over";
  return canvas;
}

function createEmblemGeometry(THREE: ThreeRuntime, silhouette: Silhouette) {
  const frontPositions: number[] = [];
  const frontUvs: number[] = [];
  const backPositions: number[] = [];
  const backUvs: number[] = [];
  const edgePositions: number[] = [];
  const halfDepth = EMBLEM_DEPTH / 2;
  const cellSize = EMBLEM_SIZE / MASK_SIZE;
  const isVisible = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= MASK_SIZE || y >= MASK_SIZE) return false;
    return silhouette.pixels[(y * MASK_SIZE + x) * 4 + 3] > 48;
  };
  const addSurfaceVertex = (
    positions: number[],
    uvs: number[],
    x: number,
    y: number,
    z: number,
    mirror: boolean,
  ) => {
    positions.push(x, y, z);
    const normalizedX = x / EMBLEM_SIZE + 0.5;
    uvs.push(mirror ? 1 - normalizedX : normalizedX, y / EMBLEM_SIZE + 0.5);
  };
  const addEdgeQuad = (
    first: readonly [number, number, number],
    second: readonly [number, number, number],
    third: readonly [number, number, number],
    fourth: readonly [number, number, number],
  ) => {
    edgePositions.push(
      ...first,
      ...second,
      ...third,
      ...first,
      ...third,
      ...fourth,
    );
  };

  for (let y = 0; y < MASK_SIZE; y += 1) {
    for (let x = 0; x < MASK_SIZE; x += 1) {
      if (!isVisible(x, y)) continue;
      const left = x * cellSize - EMBLEM_SIZE / 2;
      const right = left + cellSize;
      const top = EMBLEM_SIZE / 2 - y * cellSize;
      const bottom = top - cellSize;

      addSurfaceVertex(
        frontPositions,
        frontUvs,
        left,
        bottom,
        halfDepth,
        false,
      );
      addSurfaceVertex(
        frontPositions,
        frontUvs,
        right,
        bottom,
        halfDepth,
        false,
      );
      addSurfaceVertex(frontPositions, frontUvs, right, top, halfDepth, false);
      addSurfaceVertex(
        frontPositions,
        frontUvs,
        left,
        bottom,
        halfDepth,
        false,
      );
      addSurfaceVertex(frontPositions, frontUvs, right, top, halfDepth, false);
      addSurfaceVertex(frontPositions, frontUvs, left, top, halfDepth, false);

      addSurfaceVertex(backPositions, backUvs, left, bottom, -halfDepth, true);
      addSurfaceVertex(backPositions, backUvs, right, top, -halfDepth, true);
      addSurfaceVertex(backPositions, backUvs, right, bottom, -halfDepth, true);
      addSurfaceVertex(backPositions, backUvs, left, bottom, -halfDepth, true);
      addSurfaceVertex(backPositions, backUvs, left, top, -halfDepth, true);
      addSurfaceVertex(backPositions, backUvs, right, top, -halfDepth, true);

      if (!isVisible(x, y - 1)) {
        addEdgeQuad(
          [left, top, halfDepth],
          [right, top, halfDepth],
          [right, top, -halfDepth],
          [left, top, -halfDepth],
        );
      }
      if (!isVisible(x, y + 1)) {
        addEdgeQuad(
          [right, bottom, halfDepth],
          [left, bottom, halfDepth],
          [left, bottom, -halfDepth],
          [right, bottom, -halfDepth],
        );
      }
      if (!isVisible(x - 1, y)) {
        addEdgeQuad(
          [left, bottom, halfDepth],
          [left, top, halfDepth],
          [left, top, -halfDepth],
          [left, bottom, -halfDepth],
        );
      }
      if (!isVisible(x + 1, y)) {
        addEdgeQuad(
          [right, top, halfDepth],
          [right, bottom, halfDepth],
          [right, bottom, -halfDepth],
          [right, top, -halfDepth],
        );
      }
    }
  }

  const front = new THREE.BufferGeometry();
  front.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(frontPositions, 3),
  );
  front.setAttribute("uv", new THREE.Float32BufferAttribute(frontUvs, 2));
  front.computeVertexNormals();

  const back = new THREE.BufferGeometry();
  back.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(backPositions, 3),
  );
  back.setAttribute("uv", new THREE.Float32BufferAttribute(backUvs, 2));
  back.computeVertexNormals();

  const edge = new THREE.BufferGeometry();
  edge.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(edgePositions, 3),
  );
  edge.computeVertexNormals();

  return { back, edge, front };
}

type Props = {
  autoRotateLabel: string;
  backLabel: string;
  emblemType: EmblemType;
  fallbackEdgeColor: string;
  imageAlt: string;
  imageUrl: string;
  interactionLabel: string;
  interactionHint: string;
  rotateLeftLabel: string;
  rotateRightLabel: string;
  surname: string;
  zoomInLabel: string;
  zoomOutLabel: string;
};

export function EmblemInspector({
  autoRotateLabel,
  backLabel,
  emblemType,
  fallbackEdgeColor,
  imageAlt,
  imageUrl,
  interactionLabel,
  interactionHint,
  rotateLeftLabel,
  rotateRightLabel,
  surname,
  zoomInLabel,
  zoomOutLabel,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<SceneControls | null>(null);
  const autoRotateRef = useRef(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [panoramaReady, setPanoramaReady] = useState(false);
  const [panoramaUrl, setPanoramaUrl] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const entropy = new Uint32Array(1);
    crypto.getRandomValues(entropy);
    setPanoramaReady(false);
    setPanoramaUrl(panoramaSceneFromEntropy(entropy[0]));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (!canvas || !frame) return;
    const activeCanvas: HTMLCanvasElement = canvas;
    const activeFrame: HTMLDivElement = frame;

    let cancelled = false;
    let cleanup: (() => void) | undefined;
    setReady(false);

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
        camera.position.set(0, 0, DEFAULT_CAMERA_DISTANCE);

        const silhouette = createSilhouette(image, emblemType);
        const sampledColor = sampleSilhouetteEdgeColor(
          image,
          silhouette,
          fallbackEdgeColor,
        );
        const frontTexture = new THREE.CanvasTexture(
          createFrontCanvas(image, silhouette.canvas),
        );
        frontTexture.colorSpace = THREE.SRGBColorSpace;
        frontTexture.anisotropy = Math.min(
          8,
          renderer.capabilities.getMaxAnisotropy(),
        );

        const backTexture = new THREE.CanvasTexture(
          createBackCanvas(sampledColor, surname, backLabel, silhouette.canvas),
        );
        backTexture.colorSpace = THREE.SRGBColorSpace;
        backTexture.anisotropy = frontTexture.anisotropy;

        // Preserve the image-derived reverse color while darkening the edge
        // just enough to read as depth instead of a bright white outline.
        const edgeColor = new THREE.Color(sampledColor).multiplyScalar(0.18);
        const edgeMaterial = new THREE.MeshBasicMaterial({
          color: edgeColor,
          toneMapped: false,
        });
        const frontMaterial = new THREE.MeshStandardMaterial({
          alphaTest: 0.08,
          map: frontTexture,
          metalness: 0.04,
          roughness: 0.42,
          transparent: true,
        });
        const backMaterial = new THREE.MeshStandardMaterial({
          alphaTest: 0.08,
          map: backTexture,
          metalness: 0.12,
          roughness: 0.5,
          transparent: true,
        });
        const geometries = createEmblemGeometry(THREE, silhouette);
        const emblem = new THREE.Group();
        emblem.add(new THREE.Mesh(geometries.edge, edgeMaterial));
        emblem.add(new THREE.Mesh(geometries.front, frontMaterial));
        emblem.add(new THREE.Mesh(geometries.back, backMaterial));
        emblem.rotation.set(
          DEFAULT_FRONT_ROTATION.x,
          DEFAULT_FRONT_ROTATION.y,
          0.015,
        );
        scene.add(emblem);

        scene.add(new THREE.HemisphereLight(0xfff7e5, 0x17221b, 2.3));
        const keyLight = new THREE.DirectionalLight(0xfff3d6, 3.7);
        keyLight.position.set(-3, 4, 5);
        scene.add(keyLight);
        const rimLight = new THREE.DirectionalLight(0xd8e6ff, 0.85);
        rimLight.position.set(4, -1, -4);
        scene.add(rimLight);

        let targetX = emblem.rotation.x;
        let targetY = emblem.rotation.y;
        let targetCameraDistance = DEFAULT_CAMERA_DISTANCE;
        let dragging = false;
        let pointerX = 0;
        let pointerY = 0;
        let animationFrame = 0;
        let orbitElapsed = 0;
        let visible = true;

        controlsRef.current = {
          rotateBy(radians) {
            targetY += radians;
          },
          zoomBy(distance) {
            targetCameraDistance = clampCameraDistance(
              targetCameraDistance + distance,
            );
          },
        };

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
        };
        const endPointer = (event: PointerEvent) => {
          dragging = false;
          if (activeCanvas.hasPointerCapture(event.pointerId)) {
            activeCanvas.releasePointerCapture(event.pointerId);
          }
          activeCanvas.classList.remove(styles.inspectCanvasDragging);
        };
        const onWheel = (event: WheelEvent) => {
          event.preventDefault();
          targetCameraDistance = clampCameraDistance(
            targetCameraDistance + event.deltaY * 0.0035,
          );
        };
        const onKeyDown = (event: KeyboardEvent) => {
          const step = event.shiftKey ? 0.35 : 0.16;
          if (event.key === "ArrowLeft") targetY -= step;
          else if (event.key === "ArrowRight") targetY += step;
          else if (event.key === "ArrowUp") {
            targetX = Math.max(-0.7, targetX - step);
          } else if (event.key === "ArrowDown") {
            targetX = Math.min(0.7, targetX + step);
          } else if (
            event.key === "+" ||
            event.key === "=" ||
            event.key === "Add"
          ) {
            targetCameraDistance = clampCameraDistance(
              targetCameraDistance - CAMERA_ZOOM_STEP,
            );
          } else if (
            event.key === "-" ||
            event.key === "_" ||
            event.key === "Subtract"
          ) {
            targetCameraDistance = clampCameraDistance(
              targetCameraDistance + CAMERA_ZOOM_STEP,
            );
          } else if (event.key === "Escape") {
            targetX = DEFAULT_FRONT_ROTATION.x;
            targetY = DEFAULT_FRONT_ROTATION.y;
            targetCameraDistance = DEFAULT_CAMERA_DISTANCE;
          } else return;
          event.preventDefault();
        };

        activeCanvas.addEventListener("pointerdown", onPointerDown);
        activeCanvas.addEventListener("pointermove", onPointerMove);
        activeCanvas.addEventListener("pointerup", endPointer);
        activeCanvas.addEventListener("pointercancel", endPointer);
        activeCanvas.addEventListener("keydown", onKeyDown);
        activeCanvas.addEventListener("wheel", onWheel, { passive: false });

        const clock = new THREE.Clock();
        const render = () => {
          animationFrame = window.requestAnimationFrame(render);
          if (document.hidden || !visible) {
            clock.getDelta();
            return;
          }
          const delta = Math.min(clock.getDelta(), 0.05);
          let orbitX = 0;
          let orbitY = 0;
          if (autoRotateRef.current && !dragging) {
            orbitElapsed += delta;
            const orbit = frontOrbitAt(orbitElapsed);
            orbitX = orbit.x;
            orbitY = orbit.y;
          }
          emblem.rotation.x += (targetX + orbitX - emblem.rotation.x) * 0.09;
          emblem.rotation.y += (targetY + orbitY - emblem.rotation.y) * 0.09;
          camera.position.z += (targetCameraDistance - camera.position.z) * 0.1;
          renderer.render(scene, camera);
        };
        render();
        setReady(true);

        cleanup = () => {
          controlsRef.current = null;
          window.cancelAnimationFrame(animationFrame);
          resizeObserver.disconnect();
          visibilityObserver.disconnect();
          activeCanvas.removeEventListener("pointerdown", onPointerDown);
          activeCanvas.removeEventListener("pointermove", onPointerMove);
          activeCanvas.removeEventListener("pointerup", endPointer);
          activeCanvas.removeEventListener("pointercancel", endPointer);
          activeCanvas.removeEventListener("keydown", onKeyDown);
          activeCanvas.removeEventListener("wheel", onWheel);
          geometries.front.dispose();
          geometries.back.dispose();
          geometries.edge.dispose();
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
  }, [backLabel, emblemType, fallbackEdgeColor, imageUrl, surname]);

  const rotate = (radians: number) => {
    controlsRef.current?.rotateBy(radians);
    canvasRef.current?.focus();
  };

  const zoom = (distance: number) => {
    controlsRef.current?.zoomBy(distance);
    canvasRef.current?.focus();
  };

  return (
    <div className={styles.inspectFrame} ref={frameRef}>
      {panoramaUrl ? (
        // biome-ignore lint/performance/noImgElement: only one randomly selected local panorama should load per visit
        <img
          aria-hidden="true"
          className={`${styles.inspectPanorama} ${panoramaReady ? styles.inspectPanoramaReady : ""}`}
          onLoad={() => setPanoramaReady(true)}
          src={panoramaUrl}
          alt=""
        />
      ) : null}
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
        <>
          <span className={styles.inspectHint}>{interactionHint}</span>
          <div className={styles.inspectControls}>
            <button
              aria-label={rotateLeftLabel}
              className={styles.inspectIconButton}
              onClick={() => rotate(-0.32)}
              type="button"
            >
              <span aria-hidden="true">←</span>
            </button>
            <button
              aria-pressed={autoRotate}
              className={`${styles.inspectAutoButton} ${autoRotate ? styles.inspectAutoButtonActive : ""}`}
              onClick={() => setAutoRotate((enabled) => !enabled)}
              type="button"
            >
              <span aria-hidden="true">↻</span>
              {autoRotateLabel}
            </button>
            <button
              aria-label={rotateRightLabel}
              className={styles.inspectIconButton}
              onClick={() => rotate(0.32)}
              type="button"
            >
              <span aria-hidden="true">→</span>
            </button>
          </div>
          <div className={styles.inspectZoomControls}>
            <button
              aria-label={zoomInLabel}
              className={`${styles.inspectIconButton} ${styles.inspectZoomButton}`}
              onClick={() => zoom(-CAMERA_ZOOM_STEP)}
              title={zoomInLabel}
              type="button"
            >
              <span aria-hidden="true">+</span>
            </button>
            <button
              aria-label={zoomOutLabel}
              className={`${styles.inspectIconButton} ${styles.inspectZoomButton}`}
              onClick={() => zoom(CAMERA_ZOOM_STEP)}
              title={zoomOutLabel}
              type="button"
            >
              <span aria-hidden="true">−</span>
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
