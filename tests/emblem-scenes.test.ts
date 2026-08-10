import { describe, expect, test } from "bun:test";

import {
  EMBLEM_PANORAMA_SCENES,
  panoramaSceneFromEntropy,
} from "@/app/e/[id]/emblem-scenes";

describe("emblem panorama scenes", () => {
  test("selects one bundled panorama without loading the whole collection", () => {
    expect(panoramaSceneFromEntropy(0)).toBe(EMBLEM_PANORAMA_SCENES[0]);
    expect(panoramaSceneFromEntropy(1)).toBe(EMBLEM_PANORAMA_SCENES[1]);
    expect(panoramaSceneFromEntropy(2)).toBe(EMBLEM_PANORAMA_SCENES[2]);
    expect(panoramaSceneFromEntropy(3)).toBe(EMBLEM_PANORAMA_SCENES[0]);
  });
});
