import type { ComponentProps, ReactNode } from "react";
import { T } from "@/components/i18n/T";

export function Field({
  label,
  error,
  className = "",
  ...input
}: { label: string; error?: string } & ComponentProps<"input">) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="mb-1 block font-semibold">
        <T>{label}</T>
      </span>
      <input
        {...input}
        aria-invalid={!!error || undefined}
        className={`h-11 w-full rounded-xl border bg-white px-3.5 text-base outline-none transition-colors focus:border-kart-green ${
          error ? "border-red-500" : "border-kart-line"
        }`}
      />
      {error && (
        <span className="mt-1 block text-xs text-red-600">
          <T>{error}</T>
        </span>
      )}
    </label>
  );
}

export function PrimaryButton(props: ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={`rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark disabled:opacity-50 ${props.className ?? ""}`}
    />
  );
}

export function GhostButton(props: ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={`rounded-lg px-3 py-1.5 text-sm font-semibold text-kart-green-dark hover:bg-kart-mint ${props.className ?? ""}`}
    />
  );
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h1 className="text-2xl font-extrabold">{children}</h1>
      {action}
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) {
  return (
    <div className="rounded-3xl bg-kart-offwhite px-5 py-12 text-center text-kart-muted">
      <div className="text-5xl" aria-hidden>
        {icon}
      </div>
      <b className="mt-2 mb-1 block text-lg text-kart-ink">
        <T>{title}</T>
      </b>
      {children}
    </div>
  );
}

export function Loading() {
  return <div className="h-40 animate-pulse rounded-3xl bg-kart-offwhite" aria-label="Loading" />;
}
