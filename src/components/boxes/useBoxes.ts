"use client";

// The ready boxes the admin made, and Kids corner's picture lists. Loaded once per visit.
import { useEffect } from "react";
import { create } from "zustand";
import { apiFetch } from "@/lib/backend";
import type { BoxKind, PublicBox, PublicBoxes } from "@/lib/boxes";

const useStore = create<{ data: PublicBoxes | null; failed: boolean }>()(() => ({ data: null, failed: false }));
let loading = false;

export function useAllBoxes() {
  useEffect(() => {
    if (loading || useStore.getState().data) return;
    loading = true;
    void apiFetch<PublicBoxes>("/api/boxes").then((r) => {
      loading = false;
      useStore.setState(r.ok ? { data: r.data, failed: false } : { failed: true });
    });
  }, []);
  return useStore();
}

const NONE: PublicBox[] = [];
/** The boxes on sale of one kind; empty while loading. */
export const useBoxes = (kind: BoxKind): PublicBox[] => useAllBoxes().data?.[kind] ?? NONE;
