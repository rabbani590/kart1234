// Spreadsheets on the phone: picking one to upload, and handing one over to Excel, WhatsApp or Drive.
import { File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";

export type PickedSheet = { name: string; base64: string };
const MAX_BYTES = 2_000_000;

/** Null when the person closed the file list without choosing. */
export async function pickSheet(): Promise<PickedSheet | null> {
  const picked = await File.pickFileAsync(); // no type filter: phones name Excel and CSV types differently
  if (picked.canceled) return null;
  const file = picked.result;
  if (!/\.(xlsx|csv|txt)$/i.test(file.name)) throw new Error("Choose an Excel (.xlsx) or CSV file.");
  if (file.size > MAX_BYTES) throw new Error("This file is too big. Keep it under 2 MB.");
  return { name: file.name, base64: await file.base64() };
}

export async function saveSheet(name: string, csv: string) {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(csv);
  await shareAsync(file.uri, { mimeType: "text/csv", UTI: "public.comma-separated-values-text", dialogTitle: name });
}
