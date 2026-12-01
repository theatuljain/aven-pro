import { connection } from "next/server";
import { photos } from "@/lib/server/db";
import { fail, serverError } from "@/lib/server/http";

/** A team member photo, shown to every visitor. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const photo = await (await photos()).findOne({ _id: (await params).id });
    if (!photo) return fail("No photo found.", 404);
    return new Response(new Uint8Array(photo.data.buffer), {
      // A new upload gets a new address, so browsers may keep this one.
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    return serverError(error);
  }
}
