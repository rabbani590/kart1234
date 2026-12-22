"use client";

// The towns the admin added, as this browser knows them. Loaded with the store settings
// (pullSettings) and kept for the next visit, so an address in a new town is known at once.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { addedNames, setAddedAreas, type AddedArea } from "@/lib/data/serviceability";
import { te } from "@/lib/i18n/te";

type AreasState = { added: AddedArea[]; setAdded: (added: AddedArea[]) => void };

function apply(added: AddedArea[]) {
  setAddedAreas(added);
  for (const [en, telugu] of Object.entries(addedNames(added))) te[en] ??= telugu;
}

export const useAreas = create<AreasState>()(
  persist(
    (set, get) => ({
      added: [],
      setAdded: (added) => {
        if (!Array.isArray(added) || JSON.stringify(added) === JSON.stringify(get().added)) return;
        apply(added);
        set({ added });
      },
    }),
    {
      name: "kart-areas",
      partialize: ({ added }) => ({ added }),
      merge: (saved, now) => {
        const added = (saved as Partial<AreasState> | undefined)?.added;
        if (!Array.isArray(added)) return now;
        apply(added); // before the screens that use the list draw again
        return { ...now, added };
      },
      skipHydration: true, // loaded in <LocationPicker />
    },
  ),
);
