// The browser version of sheet-file.ts.
export type PickedSheet = { name: string; base64: string };
const MAX_BYTES = 2_000_000;

export function pickSheet(): Promise<PickedSheet | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".xlsx,.csv,.txt";
    input.oncancel = () => resolve(null);
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      if (file.size > MAX_BYTES) return reject(new Error("This file is too big. Keep it under 2 MB."));
      const reader = new FileReader();
      reader.onload = () => resolve({ name: file.name, base64: String(reader.result).split(",")[1] ?? "" });
      reader.onerror = () => reject(new Error("Couldn't open this file. Try another one."));
      reader.readAsDataURL(file);
    };
    input.click();
  });
}

export async function saveSheet(name: string, csv: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}
