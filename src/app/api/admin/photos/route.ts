import { randomUUID } from "node:crypto";
import { Binary } from "mongodb";
import { photoUrl } from "@/lib/photo";
import { isAdmin } from "@/lib/server/auth";
import { photos } from "@/lib/server/db";
import { fail, readJpeg, readJson, serverError } from "@/lib/server/http";

const MAX_PHOTO_BYTES = 160_000;

/** Stores a team member photo and returns its address. */
export async function POST(request: Request) {
  if (!isAdmin(request)) return fail("Please sign in.", 401);
  const body = (await readJson(request, 250_000)) as { image?: unknown } | null;
  const image = readJpeg(body?.image, MAX_PHOTO_BYTES);
  if (!image) return fail("This photo could not be saved. Choose a JPG, PNG or WebP picture.", 400);
  try {
    const id = randomUUID();
    await (await photos()).insertOne({ _id: id, data: new Binary(image), uploadedAt: new Date() });
    return Response.json({ url: photoUrl(id) }, { status: 201 });
  } catch (error) {
    return serverError(error);
  }
}
