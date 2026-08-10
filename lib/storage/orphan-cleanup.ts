const EMBLEM_OBJECT_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.png$/i;

export type StorageObjectEntry = {
  name: string;
  id?: string | null;
  created_at?: string | null;
};

export function findOrphanEmblemObjects(
  entries: StorageObjectEntry[],
  knownEmblemIds: Set<string>,
  olderThan: Date,
) {
  return entries.flatMap((entry) => {
    if (!entry.id || !EMBLEM_OBJECT_PATTERN.test(entry.name)) return [];
    const createdAt = entry.created_at
      ? new Date(entry.created_at).getTime()
      : Number.NaN;
    if (!Number.isFinite(createdAt) || createdAt > olderThan.getTime()) {
      return [];
    }
    const emblemId = entry.name.slice(0, -4).toLocaleLowerCase("en");
    return knownEmblemIds.has(emblemId) ? [] : [entry.name];
  });
}
