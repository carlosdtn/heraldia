import { z } from "zod";

import { surnameSlug } from "@/lib/schemas/input";

const uuidSchema = z.uuid();

export function emblemIdFromParam(value: string) {
  if (uuidSchema.safeParse(value).success) return value;
  const match = value.match(
    /-([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i,
  );
  return match && uuidSchema.safeParse(match[1]).success ? match[1] : null;
}

export function emblemSharePath(surname: string, id: string) {
  return `/e/${surnameSlug(surname)}-${id}`;
}
