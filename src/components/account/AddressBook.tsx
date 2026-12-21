"use client";

import { useState } from "react";
import { formatAddress, useAccount } from "@/lib/store/account";
import { AddressForm } from "@/components/account/AddressForm";
import { EmptyState, GhostButton, Loading, PageTitle, PrimaryButton } from "@/components/account/ui";
import { useT } from "@/lib/i18n";

const ICON = { Home: "🏠", Work: "🏢", Parents: "👵", Other: "📍" } as const;

export function AddressBook() {
  const { hydrated, addresses, removeAddress, setDefaultAddress } = useAccount();
  // "new" = adding, an id = editing that address, null = just the list
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const t = useT();

  if (!hydrated) return <Loading />;

  const addButton = editing === null && (
    <PrimaryButton type="button" onClick={() => setEditing("new")} className="text-sm">
      + {t("Add address")}
    </PrimaryButton>
  );

  return (
    <div>
      <PageTitle action={addButton}>{t("Saved addresses")}</PageTitle>

      {editing === "new" && (
        <div className="mb-4">
          <AddressForm onDone={() => setEditing(null)} />
        </div>
      )}

      {addresses.length === 0 && editing !== "new" ? (
        <EmptyState icon="📍" title="No saved addresses">
          {t("Add your home or work address for faster checkout.")}
        </EmptyState>
      ) : (
        <ul className="grid gap-3">
          {addresses.map((a) =>
            editing === a.id ? (
              <li key={a.id}>
                <AddressForm address={a} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={a.id} className="flex gap-3 rounded-2xl border border-kart-line p-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-kart-mint text-xl" aria-hidden>
                  {ICON[a.label]}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <b>{t(a.label)}</b>
                    {a.isDefault && (
                      <span className="rounded-full bg-kart-green px-2 py-0.5 text-[11px] font-bold text-white">{t("DEFAULT")}</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-kart-muted">{formatAddress(a)}</p>
                  <p className="text-sm text-kart-muted">
                    {a.name} · +91 {a.phone}
                  </p>
                  <div className="-ml-3 mt-2 flex flex-wrap gap-1">
                    <GhostButton type="button" onClick={() => setEditing(a.id)}>
                      {t("Edit")}
                    </GhostButton>
                    {!a.isDefault && (
                      <GhostButton type="button" onClick={() => setDefaultAddress(a.id)}>
                        {t("Set as default")}
                      </GhostButton>
                    )}
                    {confirmDelete === a.id ? (
                      <span className="flex items-center gap-1 text-sm">
                        {t("Delete this address?")}
                        <GhostButton type="button" className="text-red-600 hover:bg-red-50"
                          onClick={() => { removeAddress(a.id); setConfirmDelete(null); }}>
                          {t("Yes, delete")}
                        </GhostButton>
                        <GhostButton type="button" onClick={() => setConfirmDelete(null)}>
                          {t("No")}
                        </GhostButton>
                      </span>
                    ) : (
                      <GhostButton type="button" className="text-red-600 hover:bg-red-50" onClick={() => setConfirmDelete(a.id)}>
                        {t("Delete")}
                      </GhostButton>
                    )}
                  </div>
                </div>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
