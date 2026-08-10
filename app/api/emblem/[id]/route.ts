import { NextResponse } from "next/server";

import { getEmblem, getEmblemImageBytes } from "@/lib/storage/emblem-store";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const emblem = await getEmblem(id);
  if (!emblem) return new NextResponse(null, { status: 404 });
  const bytes = await getEmblemImageBytes(id);
  if (!bytes) return new NextResponse(null, { status: 404 });

  // The id is the content: a given id's bytes never change, so the response
  // can be cached forever.
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
