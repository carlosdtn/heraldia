import { createClient } from "@supabase/supabase-js";

import { findOrphanEmblemObjects } from "@/lib/storage/orphan-cleanup";
import type { Database } from "@/lib/supabase/database.types";

const BUCKET = "heraldia-emblems";
const PAGE_SIZE = 1_000;
const REMOVE_BATCH_SIZE = 100;
const DEFAULT_GRACE_HOURS = 24;

function requiredEnvironment(
  name: "SUPABASE_URL" | "SUPABASE_SERVICE_ROLE_KEY",
) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
}

function graceHours() {
  const value = Number(
    process.env.ORPHAN_STORAGE_GRACE_HOURS ?? DEFAULT_GRACE_HOURS,
  );
  if (!Number.isFinite(value) || value < 1) {
    throw new Error("ORPHAN_STORAGE_GRACE_HOURS must be at least 1.");
  }
  return value;
}

const admin = createClient<Database>(
  requiredEnvironment("SUPABASE_URL"),
  requiredEnvironment("SUPABASE_SERVICE_ROLE_KEY"),
  {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  },
);

async function listEmblemIds() {
  const ids = new Set<string>();
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await admin
      .from("heraldia_emblems")
      .select("id")
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    for (const row of data) ids.add(row.id.toLocaleLowerCase("en"));
    if (data.length < PAGE_SIZE) break;
  }
  return ids;
}

async function listStorageObjects() {
  const entries = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await admin.storage.from(BUCKET).list("", {
      limit: PAGE_SIZE,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw error;
    entries.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return entries;
}

const apply = Bun.argv.includes("--apply");
const [knownIds, storageObjects] = await Promise.all([
  listEmblemIds(),
  listStorageObjects(),
]);
const cutoff = new Date(Date.now() - graceHours() * 60 * 60 * 1_000);
const orphanPaths = findOrphanEmblemObjects(storageObjects, knownIds, cutoff);

if (apply) {
  for (
    let offset = 0;
    offset < orphanPaths.length;
    offset += REMOVE_BATCH_SIZE
  ) {
    const batch = orphanPaths.slice(offset, offset + REMOVE_BATCH_SIZE);
    const { error } = await admin.storage.from(BUCKET).remove(batch);
    if (error) throw error;
  }
}

console.log(
  JSON.stringify(
    {
      mode: apply ? "apply" : "dry-run",
      graceHours: graceHours(),
      databaseRows: knownIds.size,
      storageObjects: storageObjects.length,
      orphanCount: orphanPaths.length,
      orphanPaths,
    },
    null,
    2,
  ),
);
