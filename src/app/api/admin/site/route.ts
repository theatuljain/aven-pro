import { photoId } from "@/lib/photo";
import { isAdmin } from "@/lib/server/auth";
import { photos, sites } from "@/lib/server/db";
import { fail, readJson, serverError } from "@/lib/server/http";
import type { SiteDocument } from "@/lib/types";

const isObject = (value: unknown) => !!value && typeof value === "object" && !Array.isArray(value);

const isQrImage = (value: unknown) =>
  value === undefined ||
  value === "" ||
  (typeof value === "string" &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) &&
    value.length <= 280_000);

function valid(body: Partial<SiteDocument> | null): body is SiteDocument {
  const payment = isObject(body?.content) ? (body!.content as { payment?: { qrImage?: unknown } }).payment : undefined;
  return (
    !!body &&
    Number.isInteger(body.version) &&
    Array.isArray(body.competitions) &&
    body.competitions.every((c) => isObject(c) && typeof c.slug === "string" && !!c.slug && typeof c.name === "string") &&
    isObject(body.content) &&
    isQrImage(payment?.qrImage)
  );
}

const teamPhotos = (content: SiteDocument["content"]) =>
  (Array.isArray(content?.team) ? content.team : []).map((p) => photoId(String(p?.image ?? ""))).filter(Boolean);

/** Deletes team photos that the saved website no longer uses. */
async function removeUnused(before: SiteDocument["content"], after: SiteDocument["content"]) {
  const kept = new Set(teamPhotos(after));
  const unused = teamPhotos(before).filter((id) => !kept.has(id));
  if (unused.length) await (await photos()).deleteMany({ _id: { $in: unused } });
}

/** Saves admin changes, unless someone else saved first. */
export async function PUT(request: Request) {
  if (!isAdmin(request)) return fail("Please sign in.", 401);
  const body = (await readJson(request, 1_000_000)) as Partial<SiteDocument> | null;
  if (!valid(body)) return fail("Invalid website data.", 400);
  try {
    const previous = await (await sites()).findOneAndUpdate(
      { _id: "site", version: body.version },
      { $set: { competitions: body.competitions, content: body.content, version: body.version + 1 } },
      { returnDocument: "before" },
    );
    if (!previous) return fail("The data changed in another window.", 409);
    // The save has worked even if this clean up fails.
    await removeUnused(previous.content, body.content).catch((error) => console.error(error));
    return Response.json({ version: body.version + 1, competitions: body.competitions, content: body.content });
  } catch (error) {
    return serverError(error);
  }
}
