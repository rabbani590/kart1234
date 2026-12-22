"use client";

import { useState } from "react";
import { COMPLAINT_PHOTOS } from "@/lib/complaints";
import { useT } from "@/lib/i18n";
import { shrinkPhoto } from "@/lib/shrink-photo";

/** Up to three photos from the camera or gallery, shrunk and ready to send. */
export function PhotoPicker({ photos, onChange }: { photos: string[]; onChange: (photos: string[]) => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const add = async (files: File[]) => {
    setBusy(true);
    const made = await Promise.all(files.slice(0, COMPLAINT_PHOTOS - photos.length).map(shrinkPhoto));
    setBusy(false);
    setError(made.includes(null) ? t("We couldn't open that photo. Please try another one.") : "");
    onChange([...photos, ...made.filter((p) => p !== null)]);
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2.5">
        {photos.map((p, i) => (
          <div key={i} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p} alt={t("Photo {n}", { n: i + 1 })} className="size-20 rounded-xl border border-kart-line object-cover" />
            <button
              type="button"
              aria-label={t("Remove photo {n}", { n: i + 1 })}
              onClick={() => onChange(photos.filter((_, j) => j !== i))}
              className="absolute -top-2 -right-2 grid size-8 place-items-center rounded-full border border-kart-line bg-white font-bold shadow-kart"
            >
              ×
            </button>
          </div>
        ))}
        {photos.length < COMPLAINT_PHOTOS && (
          <label className="grid size-20 cursor-pointer place-items-center rounded-xl border-[1.5px] border-dashed border-kart-green bg-kart-mint text-center text-xs font-bold text-kart-green-dark focus-within:outline-2 focus-within:outline-kart-green">
            <span>
              <span className="block text-xl" aria-hidden>📷</span>
              {busy ? "…" : t("Add photo")}
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={busy}
              className="sr-only"
              onChange={(e) => {
                const files = [...(e.target.files ?? [])];
                e.target.value = ""; // the same photo can be picked again
                if (files.length) void add(files);
              }}
            />
          </label>
        )}
      </div>
      {error && <p role="alert" className="mt-1.5 text-sm font-semibold text-red-600">{error}</p>}
    </div>
  );
}
