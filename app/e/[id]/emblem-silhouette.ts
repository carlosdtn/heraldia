const MIN_ALPHA_COVERAGE = 0.04;
const MAX_ALPHA_COVERAGE = 0.94;

type Rgb = readonly [number, number, number];

function colorDistance(red: number, green: number, blue: number, color: Rgb) {
  return Math.hypot(red - color[0], green - color[1], blue - color[2]);
}

function cornerAverage(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  startX: number,
  startY: number,
  size: number,
): Rgb {
  let red = 0;
  let green = 0;
  let blue = 0;
  let count = 0;

  for (let y = startY; y < Math.min(startY + size, height); y += 1) {
    for (let x = startX; x < Math.min(startX + size, width); x += 1) {
      const offset = (y * width + x) * 4;
      red += pixels[offset];
      green += pixels[offset + 1];
      blue += pixels[offset + 2];
      count += 1;
    }
  }

  return [red / count, green / count, blue / count];
}

function expectedBackground(
  x: number,
  y: number,
  width: number,
  height: number,
  corners: readonly [Rgb, Rgb, Rgb, Rgb],
): Rgb {
  const horizontal = width > 1 ? x / (width - 1) : 0;
  const vertical = height > 1 ? y / (height - 1) : 0;
  const [topLeft, topRight, bottomLeft, bottomRight] = corners;
  const top: Rgb = [
    topLeft[0] + (topRight[0] - topLeft[0]) * horizontal,
    topLeft[1] + (topRight[1] - topLeft[1]) * horizontal,
    topLeft[2] + (topRight[2] - topLeft[2]) * horizontal,
  ];
  const bottom: Rgb = [
    bottomLeft[0] + (bottomRight[0] - bottomLeft[0]) * horizontal,
    bottomLeft[1] + (bottomRight[1] - bottomLeft[1]) * horizontal,
    bottomLeft[2] + (bottomRight[2] - bottomLeft[2]) * horizontal,
  ];

  return [
    top[0] + (bottom[0] - top[0]) * vertical,
    top[1] + (bottom[1] - top[1]) * vertical,
    top[2] + (bottom[2] - top[2]) * vertical,
  ];
}

function dilate(
  mask: Uint8Array,
  width: number,
  height: number,
  radius: number,
) {
  const result = new Uint8Array(mask.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let filled = false;
      for (let offsetY = -radius; offsetY <= radius && !filled; offsetY += 1) {
        const sampleY = y + offsetY;
        if (sampleY < 0 || sampleY >= height) continue;
        for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
          const sampleX = x + offsetX;
          if (sampleX < 0 || sampleX >= width) continue;
          if (mask[sampleY * width + sampleX]) {
            filled = true;
            break;
          }
        }
      }
      result[y * width + x] = filled ? 1 : 0;
    }
  }
  return result;
}

function erode(
  mask: Uint8Array,
  width: number,
  height: number,
  radius: number,
) {
  const result = new Uint8Array(mask.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let filled = true;
      for (let offsetY = -radius; offsetY <= radius && filled; offsetY += 1) {
        const sampleY = y + offsetY;
        if (sampleY < 0 || sampleY >= height) {
          filled = false;
          break;
        }
        for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
          const sampleX = x + offsetX;
          if (
            sampleX < 0 ||
            sampleX >= width ||
            !mask[sampleY * width + sampleX]
          ) {
            filled = false;
            break;
          }
        }
      }
      result[y * width + x] = filled ? 1 : 0;
    }
  }
  return result;
}

function dominantComponent(mask: Uint8Array, width: number, height: number) {
  const visited = new Uint8Array(mask.length);
  let best: number[] = [];
  let bestScore = 0;
  const centerX = (width - 1) / 2;
  const centerY = (height - 1) / 2;
  const diagonal = Math.hypot(width, height);

  for (let start = 0; start < mask.length; start += 1) {
    if (!mask[start] || visited[start]) continue;
    const queue = [start];
    const component: number[] = [];
    visited[start] = 1;
    let sumX = 0;
    let sumY = 0;
    let touchesEdge = false;

    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      const index = queue[cursor];
      component.push(index);
      const x = index % width;
      const y = Math.floor(index / width);
      sumX += x;
      sumY += y;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        touchesEdge = true;
      }

      const neighbours = [index - 1, index + 1, index - width, index + width];
      for (const neighbour of neighbours) {
        if (neighbour < 0 || neighbour >= mask.length) continue;
        const neighbourX = neighbour % width;
        if (Math.abs(neighbourX - x) > 1) continue;
        if (!mask[neighbour] || visited[neighbour]) continue;
        visited[neighbour] = 1;
        queue.push(neighbour);
      }
    }

    const centroidX = sumX / component.length;
    const centroidY = sumY / component.length;
    const centerDistance = Math.hypot(centroidX - centerX, centroidY - centerY);
    const score =
      component.length *
      Math.max(0.25, 1 - centerDistance / (diagonal * 0.45)) *
      (touchesEdge ? 0.2 : 1);
    if (score > bestScore) {
      best = component;
      bestScore = score;
    }
  }

  const result = new Uint8Array(mask.length);
  for (const index of best) result[index] = 1;
  return result;
}

function fillHoles(mask: Uint8Array, width: number, height: number) {
  const outside = new Uint8Array(mask.length);
  const queue: number[] = [];
  const add = (index: number) => {
    if (mask[index] || outside[index]) return;
    outside[index] = 1;
    queue.push(index);
  };

  for (let x = 0; x < width; x += 1) {
    add(x);
    add((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    add(y * width);
    add(y * width + width - 1);
  }

  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const index = queue[cursor];
    const x = index % width;
    const neighbours = [index - 1, index + 1, index - width, index + width];
    for (const neighbour of neighbours) {
      if (neighbour < 0 || neighbour >= mask.length) continue;
      if (Math.abs((neighbour % width) - x) > 1) continue;
      add(neighbour);
    }
  }

  const result = new Uint8Array(mask.length);
  for (let index = 0; index < result.length; index += 1) {
    result[index] = mask[index] || !outside[index] ? 1 : 0;
  }
  return result;
}

function isPlausibleSilhouette(
  mask: Uint8Array,
  width: number,
  height: number,
) {
  let count = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let sumX = 0;
  let sumY = 0;

  for (let index = 0; index < mask.length; index += 1) {
    if (!mask[index]) continue;
    const x = index % width;
    const y = Math.floor(index / width);
    count += 1;
    sumX += x;
    sumY += y;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }

  const coverage = count / mask.length;
  if (coverage < 0.08 || coverage > 0.78 || count === 0) return false;
  const boundsWidth = (maxX - minX + 1) / width;
  const boundsHeight = (maxY - minY + 1) / height;
  if (boundsWidth < 0.28 || boundsHeight < 0.28) return false;
  if (boundsWidth > 0.96 || boundsHeight > 0.96) return false;
  const centerOffsetX = Math.abs(sumX / count / width - 0.5);
  const centerOffsetY = Math.abs(sumY / count / height - 0.5);
  return centerOffsetX < 0.2 && centerOffsetY < 0.2;
}

function alphaSilhouette(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
) {
  const mask = new Uint8ClampedArray(width * height);
  let visible = 0;
  let translucent = 0;

  for (let index = 0; index < mask.length; index += 1) {
    const alpha = pixels[index * 4 + 3];
    mask[index] = alpha;
    if (alpha > 24) visible += 1;
    if (alpha < 245) translucent += 1;
  }

  const coverage = visible / mask.length;
  if (
    translucent / mask.length < 0.005 ||
    coverage < MIN_ALPHA_COVERAGE ||
    coverage > MAX_ALPHA_COVERAGE
  ) {
    return null;
  }
  return mask;
}

export function extractEmblemSilhouette(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
) {
  if (pixels.length !== width * height * 4 || width < 2 || height < 2) {
    return null;
  }

  const fromAlpha = alphaSilhouette(pixels, width, height);
  if (fromAlpha) return fromAlpha;

  const patchSize = Math.max(2, Math.round(Math.min(width, height) * 0.08));
  const corners: readonly [Rgb, Rgb, Rgb, Rgb] = [
    cornerAverage(pixels, width, height, 0, 0, patchSize),
    cornerAverage(pixels, width, height, width - patchSize, 0, patchSize),
    cornerAverage(pixels, width, height, 0, height - patchSize, patchSize),
    cornerAverage(
      pixels,
      width,
      height,
      width - patchSize,
      height - patchSize,
      patchSize,
    ),
  ];
  const borderResiduals: number[] = [];
  const borderDepth = Math.max(1, Math.round(Math.min(width, height) * 0.03));

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (
        x >= borderDepth &&
        x < width - borderDepth &&
        y >= borderDepth &&
        y < height - borderDepth
      ) {
        continue;
      }
      const offset = (y * width + x) * 4;
      borderResiduals.push(
        colorDistance(
          pixels[offset],
          pixels[offset + 1],
          pixels[offset + 2],
          expectedBackground(x, y, width, height, corners),
        ),
      );
    }
  }
  borderResiduals.sort((left, right) => left - right);
  const percentile =
    borderResiduals[Math.floor(borderResiduals.length * 0.9)] ?? 0;
  const threshold = Math.min(72, Math.max(32, percentile + 20));
  const candidate = new Uint8Array(width * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const distance = colorDistance(
        pixels[offset],
        pixels[offset + 1],
        pixels[offset + 2],
        expectedBackground(x, y, width, height, corners),
      );
      candidate[y * width + x] = distance > threshold ? 1 : 0;
    }
  }

  const closed = erode(dilate(candidate, width, height, 2), width, height, 1);
  const silhouette = fillHoles(
    dominantComponent(closed, width, height),
    width,
    height,
  );
  if (!isPlausibleSilhouette(silhouette, width, height)) return null;

  return Uint8ClampedArray.from(silhouette, (value) => value * 255);
}
