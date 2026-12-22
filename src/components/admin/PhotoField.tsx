"use client";

// Picks a photo, shrinks it and uploads it for a local shop. `onPick` gets the new photo's id, or "" when it is taken off.
import { useRef, useState } from "react";
import { Pic } from "@/components/ui/Pic";
import { apiFetch } from "@/lib/backend";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { btnGhost } from "./ui";

export function PhotoField({ shopId, label, photo, icon, onPick }: { shopId: string; label: string; photo: string; icon: string; onPick: (id: string) => unknown }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const upload = async (file: File) => {
    setBusy(true);
    setError("");
    const data = await shrinkPhoto(file, 1000);
    if (!data) setError("This file is not a photo we can open. Use a JPG or PNG.");
    else {
      const r = await apiFetch<{ photo: string }>(`/api/admin/stores/${shopId}/photos`, { body: { data } });
      if (r.ok) await onPick(r.data.photo);
      else setError(r.error);
    }
    setBusy(false);
  };
  return (
    <div className="text-sm font-semibold">
      {label}
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <Pic photo={photo} icon={icon} className="size-14 rounded-xl border border-kart-line bg-white text-3xl" />
        <button type="button" className={btnGhost} disabled={busy} onClick={() => input.current?.click()}>{busy ? "Uploading…" : photo ? "Change photo" : "Add photo"}</button>
        {photo && <button type="button" className={btnGhost} disabled={busy} onClick={() => onPick("")}>Remove photo</button>}
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          aria-label={label}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void upload(file);
          }}
        />
      </div>
      {error && <p role="alert" className="mt-1 text-red-700">{error}</p>}
    </div>
  );
}
