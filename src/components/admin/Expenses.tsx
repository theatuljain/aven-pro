"use client";

import { useCallback, useEffect, useState } from "react";
import { checkExpense, groupByMember, total } from "@/lib/expense";
import { api } from "@/lib/store";
import { PAYMENT_MODES, type Expense } from "@/lib/types";
import { money } from "@/lib/utils";
import { Field } from "../Field";
import { Title } from "./common";

const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};
const showDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { dateStyle: "medium" });
const empty = () => ({ member: "", spentOn: "", amount: "", mode: PAYMENT_MODES[0] as string, date: today() });

export function Expenses() {
  const [items, setItems] = useState<Expense[] | null>(null);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [listError, setListError] = useState("");
  const [saved, setSaved] = useState("");

  const refresh = useCallback(() => {
    api<Expense[]>("/api/admin/expenses")
      .then((result) => {
        setItems(result);
        setListError("");
      })
      .catch((e: Error) => setListError(e.message));
  }, []);
  useEffect(refresh, [refresh]);

  const groups = groupByMember(items ?? []);
  const set = (value: Partial<typeof form>) => {
    setForm((current) => ({ ...current, ...value }));
    setFormError("");
    setSaved("");
  };
  const cancel = () => {
    setEditId("");
    setForm(empty());
    setFormError("");
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = checkExpense(form);
    if ("error" in result) return setFormError(result.error);
    setBusy(true);
    setFormError("");
    try {
      if (editId) {
        await api(`/api/admin/expenses/${encodeURIComponent(editId)}`, "PUT", result.data);
        cancel();
      } else {
        await api("/api/admin/expenses", "POST", result.data);
        // The name and date stay, so the next entry is quicker.
        setForm((current) => ({ ...current, spentOn: "", amount: "" }));
      }
      setSaved("✓ Saved");
      refresh();
    } catch (e) {
      setFormError((e as Error).message);
    }
    setBusy(false);
  }

  function edit(e: Expense) {
    setEditId(e.id);
    setForm({ member: e.member, spentOn: e.spentOn, amount: String(e.amount), mode: e.mode, date: e.date });
    setFormError("");
    setSaved("");
    window.scrollTo({ top: 0 });
  }

  async function remove(e: Expense) {
    if (!window.confirm(`Delete ${money(e.amount)} spent on "${e.spentOn}" by ${e.member}? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/expenses/${encodeURIComponent(e.id)}`, "DELETE");
      if (e.id === editId) cancel();
    } catch (error) {
      window.alert((error as Error).message);
    }
    refresh();
  }

  return (
    <>
      <Title text="Money spent by AvenPro members. Not shown on the website.">Expense Records</Title>

      <form noValidate onSubmit={submit} className="card mb-6 space-y-4 p-6">
        <h2 className="font-display text-xl font-semibold text-brand">{editId ? "Edit entry" : "New entry"}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Member name *">
            <input className="input" list="expense-members" maxLength={80} value={form.member} onChange={(e) => set({ member: e.target.value })} />
          </Field>
          <Field label="Spent on *">
            <input className="input" maxLength={200} placeholder="For example, lights" value={form.spentOn} onChange={(e) => set({ spentOn: e.target.value })} />
          </Field>
          <Field label="Amount (₹) *">
            <input type="number" min="0" step="0.01" inputMode="decimal" className="input" value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
          </Field>
          <Field label="Payment mode *">
            <select className="input" value={form.mode} onChange={(e) => set({ mode: e.target.value })}>
              {PAYMENT_MODES.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Field>
          <Field label="Date *">
            <input type="date" className="input" value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
        </div>
        <datalist id="expense-members">
          {groups.map((g) => <option key={g.key} value={g.member} />)}
        </datalist>
        {formError && <p role="alert" className="text-sm font-medium text-accent">{formError}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="btn-primary">{busy ? "Saving…" : editId ? "Update entry" : "Add entry"}</button>
          {editId && <button type="button" className="btn-outline" onClick={cancel}>Cancel</button>}
          {saved && <span role="status" className="text-sm font-medium text-brand">{saved}</span>}
        </div>
      </form>

      {listError && (
        <p role="alert" className="mb-4 text-sm font-medium text-accent">
          {listError} <button type="button" className="cursor-pointer underline" onClick={refresh}>Try again</button>
        </p>
      )}
      {!items ? (
        !listError && <p role="status" className="text-zinc-500">Loading expenses…</p>
      ) : !items.length ? (
        <p className="card p-8 text-center text-zinc-500">No expenses added yet.</p>
      ) : (
        <>
          <div className="mb-6 rounded-2xl bg-brand-dark p-5 text-white">
            <p className="text-sm text-white/75">Total spent by all members ({items.length} {items.length === 1 ? "entry" : "entries"})</p>
            <p className="font-display text-4xl font-bold text-gold">{money(total(items))}</p>
          </div>
          <div className="space-y-6">
            {groups.map((g) => (
              <section key={g.key} aria-label={g.member} className="card overflow-x-auto">
                <h2 className="flex items-center justify-between gap-3 bg-brand-light px-4 py-3 font-semibold text-brand-dark">
                  <span className="break-all">{g.member}</span>
                  <span className="whitespace-nowrap">{money(g.total)}</span>
                </h2>
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="text-xs uppercase text-brand">
                    <tr>{["Date", "Spent on", "Payment mode", "Amount", "Action"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {g.entries.map((e) => (
                      <tr key={e.id} className="border-t">
                        <td className="whitespace-nowrap p-3">{showDate(e.date)}</td>
                        <td className="break-words p-3">{e.spentOn}</td>
                        <td className="p-3">{e.mode}</td>
                        <td className="whitespace-nowrap p-3 font-medium">{money(e.amount)}</td>
                        <td className="p-3">
                          <div className="flex gap-2">
                            <button type="button" className="btn-outline" onClick={() => edit(e)}>Edit</button>
                            <button type="button" className="btn-outline" onClick={() => remove(e)}>Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-brand font-bold">
                      <td className="p-3" colSpan={3}>Total</td>
                      <td className="whitespace-nowrap p-3">{money(g.total)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}
