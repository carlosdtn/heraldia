export const EMBLEM_PANORAMA_SCENES = [
  "/emblem-scenes/andean-highlands.webp",
  "/emblem-scenes/iberian-coast.webp",
  "/emblem-scenes/carpathian-forest.webp",
] as const;

export function panoramaSceneFromEntropy(entropy: number) {
  const index = (Math.trunc(entropy) >>> 0) % EMBLEM_PANORAMA_SCENES.length;
  return EMBLEM_PANORAMA_SCENES[index];
}
