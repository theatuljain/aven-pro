import { checkExpense } from "@/lib/expense";
import { isAdmin } from "@/lib/server/auth";
import { expenses } from "@/lib/server/db";
import { fail, readJson, serverError } from "@/lib/server/http";

type Context = { params: Promise<{ id: string }> };

const missing = () => fail("This entry no longer exists. Refresh the list.", 404);

export async function PUT(request: Request, { params }: Context) {
  if (!isAdmin(request)) return fail("Please sign in.", 401);
  const result = checkExpense(await readJson(request, 2_000));
  if ("error" in result) return fail(result.error, 400);
  const { id } = await params;
  try {
    const update = await (await expenses()).updateOne({ id }, { $set: result.data });
    return update.matchedCount ? Response.json({ ok: true }) : missing();
  } catch (error) {
    return serverError(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  if (!isAdmin(request)) return fail("Please sign in.", 401);
  const { id } = await params;
  try {
    const result = await (await expenses()).deleteOne({ id });
    return result.deletedCount ? Response.json({ ok: true }) : missing();
  } catch (error) {
    return serverError(error);
  }
}
