import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { checkExpense } from "@/lib/expense";
import { isAdmin } from "@/lib/server/auth";
import { expenses } from "@/lib/server/db";
import { fail, readJson, serverError } from "@/lib/server/http";

export async function GET(request: Request) {
  await connection();
  if (!isAdmin(request)) return fail("Please sign in.", 401);
  try {
    const list = await (await expenses())
      .find({}, { projection: { _id: 0 } })
      .sort({ date: 1, createdAt: 1 })
      .limit(10_000)
      .toArray();
    return Response.json(list, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(request: Request) {
  if (!isAdmin(request)) return fail("Please sign in.", 401);
  const result = checkExpense(await readJson(request, 2_000));
  if ("error" in result) return fail(result.error, 400);
  try {
    const expense = { id: randomUUID(), ...result.data, createdAt: new Date().toISOString() };
    await (await expenses()).insertOne({ ...expense });
    return Response.json(expense, { status: 201 });
  } catch (error) {
    return serverError(error);
  }
}
