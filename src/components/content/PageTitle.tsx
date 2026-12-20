import { T } from "@/components/i18n/T";

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mt-5 mb-5">
      <h1 className="text-2xl font-extrabold md:text-3xl">
        <T>{title}</T>
      </h1>
      {sub && (
        <p className="mt-1 text-kart-muted">
          <T>{sub}</T>
        </p>
      )}
    </div>
  );
}
