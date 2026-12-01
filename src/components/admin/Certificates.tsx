"use client";

import { useState } from "react";
import { downloadCertificatesPdf } from "@/lib/certificate";
import { useData } from "@/lib/store";
import type { Registration } from "@/lib/types";
import { Title } from "./common";
import { STATUS } from "./Registrations";
import { useRegistrations } from "./Shell";

function Entry({ r }: { r: Registration }) {
  const eventDate = useData().content.event.date;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isGroup = r.type === "group";
  const name = isGroup ? r.teamName : r.participantName;

  async function download(memberName?: string) {
    setBusy(true);
    setError("");
    try {
      await downloadCertificatesPdf(r, { eventDate, memberName });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate certificate PDF.");
    }
    setBusy(false);
  }

  return (
    <li aria-label={name} className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words font-semibold text-brand-dark">{name}</h2>
          <p className="text-sm text-zinc-600">
            {r.competitionName} · {isGroup ? `Team of ${r.members.length}, leader ${r.participantName}` : "Individual"} · {r.phone} · {r.id}
          </p>
          {r.paymentStatus !== "Approved" && <p className="text-xs font-medium text-amber-700">Payment status: {STATUS[r.paymentStatus]}</p>}
        </div>
        <button type="button" disabled={busy} className="btn-green shrink-0" onClick={() => download()}>
          {busy ? "Preparing PDF…" : isGroup ? `Download all (${r.members.length} pages)` : "Download certificate"}
        </button>
      </div>
      {isGroup && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-semibold text-brand">Member certificates</summary>
          <ol className="mt-2 grid list-decimal gap-2 pl-5 text-sm sm:grid-cols-2">
            {r.members.map((m, i) => (
              <li key={i}>
                <span className="mr-2 break-words">{m.name}{m.phone && `, ${m.phone}`}</span>
                <button type="button" disabled={busy} aria-label={`Download certificate of ${m.name}`} className="cursor-pointer text-xs font-semibold text-brand underline" onClick={() => download(m.name)}>
                  PDF
                </button>
              </li>
            ))}
          </ol>
        </details>
      )}
      {error && <p role="alert" className="mt-2 text-xs font-medium text-accent">{error}</p>}
    </li>
  );
}

export function Certificates() {
  const { registrations, loaded, error, refresh } = useRegistrations();
  const [search, setSearch] = useState("");
  const [competition, setCompetition] = useState("");
  const [approvedOnly, setApprovedOnly] = useState(true);
  const query = search.trim().toLowerCase();
  const competitions = [...new Set(registrations.map((r) => r.competitionName))].sort();
  const items = registrations.filter((r) =>
    (!approvedOnly || r.paymentStatus === "Approved") &&
    (!competition || r.competitionName === competition) &&
    [r.participantName, r.teamName, r.phone, r.id, ...r.members.map((m) => m.name)].join(" ").toLowerCase().includes(query));

  return (
    <>
      <Title text="Certificate of Participation (PDF) with a blank signature line. Download, sign and send it.">Certificates</Title>
      <div className="mb-3 grid gap-3 sm:grid-cols-[20rem_14rem]">
        <input className="input" aria-label="Search certificates" placeholder="Search name, team, phone…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="input" aria-label="Competition" value={competition} onChange={(e) => setCompetition(e.target.value)}>
          <option value="">All competitions</option>
          {competitions.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={approvedOnly} onChange={(e) => setApprovedOnly(e.target.checked)} />
          Only approved payments
        </label>
        <button type="button" className="btn-outline" onClick={refresh}>Refresh list</button>
      </div>
      {error && <p role="alert" className="mb-3 text-sm text-accent">{error}</p>}
      {!loaded ? (
        <p className="text-zinc-500">Loading registrations…</p>
      ) : !items.length ? (
        <p className="card p-8 text-center text-zinc-500">
          {approvedOnly ? "No approved registrations found. Approve a payment in Registrations, or untick the box above." : "No registrations found."}
        </p>
      ) : (
        <ul className="space-y-4">{items.map((r) => <Entry key={r.id} r={r} />)}</ul>
      )}
    </>
  );
}
