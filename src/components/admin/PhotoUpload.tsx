"use client";

import { useState } from "react";
import { compressImage } from "@/lib/image";
import { api } from "@/lib/store";
import { Picture } from "../Media";

/** Uploads a team member photo from the admin's device into the database. */
export function PhotoUpload({ name, value, onChange }: { name: string; value: string; onChange: (url: string) => void }) {
  const [status, setStatus] = useState<{ text: string; error?: boolean }>();
  const [busy, setBusy] = useState(false);

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setStatus({ text: "Uploading photo…" });
    try {
      let image: string;
      try {
        image = await compressImage(file, 200_000);
      } catch {
        throw new Error("This picture could not be read. Choose a JPG, PNG or WebP photo.");
      }
      const { url } = await api<{ url: string }>("/api/admin/photos", "POST", { image });
      onChange(url);
      setStatus({ text: "Photo uploaded. Press Save changes to show it on the website." });
    } catch (e) {
      setStatus({ text: (e as Error).message, error: true });
    }
    setBusy(false);
  }

  return (
    <div className="flex items-center gap-3">
      <Picture id={value} alt={name || "Member photo"} icon="👤" className="size-20 shrink-0 rounded-full" />
      <div className="flex-1">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Photo</span>
          <input type="file" disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={upload}
            className="block w-full text-sm file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-brand-light file:px-4 file:py-2 file:font-semibold file:text-brand" />
        </label>
        {value && !busy && (
          <button type="button" className="mt-1 cursor-pointer text-xs font-semibold text-accent underline" onClick={() => { onChange(""); setStatus({ text: "Photo removed. Press Save changes." }); }}>
            Remove photo
          </button>
        )}
        {status && <p role="status" className={`mt-1 text-xs font-medium ${status.error ? "text-accent" : "text-brand"}`}>{status.text}</p>}
      </div>
    </div>
  );
}
