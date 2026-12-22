type Cell = string | number | null | undefined;

/** One spreadsheet cell. Text that starts like a formula gets a quote in front, so opening the file never runs it. */
const cell = (v: Cell) => {
  if (typeof v === "number") return String(v);
  const s = String(v ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const toCsv = (rows: Cell[][]) => rows.map((r) => r.map(cell).join(",")).join("\r\n");

export function downloadCsv(name: string, rows: Cell[][]) {
  const url = URL.createObjectURL(new Blob(["\uFEFF" + toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
