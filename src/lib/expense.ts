import { PAYMENT_MODES, type Expense } from "./types";

export type ExpenseInput = Pick<Expense, "member" | "spentOn" | "amount" | "mode" | "date">;

const clean = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();

const isDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

/** Used by the form and again by the server. */
export function checkExpense(input: unknown): { data: ExpenseInput } | { error: string } {
  const body = (input ?? {}) as Record<string, unknown>;
  const member = clean(body.member);
  const spentOn = clean(body.spentOn);
  const amount = Number(body.amount);
  const mode = PAYMENT_MODES.find((m) => m === body.mode);
  const date = clean(body.date);
  if (!member || member.length > 80) return { error: "Enter the member name (up to 80 letters)." };
  if (!spentOn || spentOn.length > 200) return { error: "Write what the money was spent on (up to 200 letters)." };
  if (!(amount > 0) || amount > 10_000_000 || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) {
    return { error: "Enter an amount above 0, with at most 2 decimals." };
  }
  if (!mode) return { error: "Choose the payment mode." };
  if (!isDate(date)) return { error: "Choose the date." };
  return { data: { member, spentOn, amount: Math.round(amount * 100) / 100, mode, date } };
}

/** Added in paise, so decimals do not drift. */
export const total = (items: Expense[]) => items.reduce((sum, e) => sum + Math.round(e.amount * 100), 0) / 100;

/** One group per member. Capital letters and extra spaces do not split a name. */
export function groupByMember(items: Expense[]) {
  const groups = new Map<string, Expense[]>();
  for (const item of [...items].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))) {
    const key = clean(item.member).toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, entries]) => ({ key, member: entries[0].member, entries, total: total(entries) }));
}
