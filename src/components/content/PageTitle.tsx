export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mt-5 mb-5">
      <h1 className="text-2xl font-extrabold md:text-3xl">{title}</h1>
      {sub && <p className="mt-1 text-kart-muted">{sub}</p>}
    </div>
  );
}
