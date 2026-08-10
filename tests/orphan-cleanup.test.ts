import { describe, expect, test } from "bun:test";

import { findOrphanEmblemObjects } from "@/lib/storage/orphan-cleanup";

const retainedId = "11111111-1111-4111-8111-111111111111";
const orphanId = "22222222-2222-4222-8222-222222222222";
const recentId = "33333333-3333-4333-8333-333333333333";

describe("emblem Storage cleanup", () => {
  test("selects only old UUID PNGs without a matching database row", () => {
    const orphans = findOrphanEmblemObjects(
      [
        {
          id: "storage-retained",
          name: `${retainedId}.png`,
          created_at: "2026-08-01T00:00:00.000Z",
        },
        {
          id: "storage-orphan",
          name: `${orphanId}.png`,
          created_at: "2026-08-01T00:00:00.000Z",
        },
        {
          id: "storage-recent",
          name: `${recentId}.png`,
          created_at: "2026-08-10T11:30:00.000Z",
        },
        {
          id: "storage-unexpected",
          name: "do-not-delete.txt",
          created_at: "2026-01-01T00:00:00.000Z",
        },
      ],
      new Set([retainedId]),
      new Date("2026-08-10T11:00:00.000Z"),
    );

    expect(orphans).toEqual([`${orphanId}.png`]);
  });
});
