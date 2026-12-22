// Reads the rows of a product list: an Excel file (.xlsx), a CSV file, cells pasted from a
// sheet, or a plain typed list. Only text comes out; bulk.ts decides what it means.
import { inflateRawSync } from "node:zlib";
import { ApiError } from "./http";

const MAX_BYTES = 2_000_000;
const MAX_SHEET = 20_000_000; // unpacked: a small file can hide a huge one
const MAX_COLUMNS = 60;

const badFile = () => new ApiError(400, "bad_file", "This file can't be read. Save it as Excel (.xlsx) or CSV and try again.");

/** A file as base64. */
export function fileRows(base64: string): string[][] {
  if (base64.length > (MAX_BYTES * 4) / 3 + 100) throw new ApiError(413, "too_big", "The file is too big. Send up to 2 MB.");
  const bytes = Buffer.from(base64, "base64");
  if (bytes.subarray(0, 2).toString("latin1") === "PK") {
    try {
      return xlsxRows(bytes);
    } catch (e) {
      throw e instanceof ApiError ? e : badFile();
    }
  }
  if (bytes.includes(0) && !(bytes[0] === 0xff && bytes[1] === 0xfe)) throw badFile(); // an old .xls, a photo, a PDF
  const text = bytes[0] === 0xff && bytes[1] === 0xfe ? bytes.toString("utf16le") : bytes.toString("utf8");
  if (text.startsWith("%PDF")) throw badFile();
  return cells(text);
}

/** CSV or cells copied from a sheet. The separator is the one the first line uses most. */
export function cells(text: string): string[][] {
  const s = text.replace(/^\uFEFF/, "");
  const first = s.slice(0, s.search(/\n|$/)).replace(/"[^"]*"/g, "");
  const sep = ["\t", ";", ","].map((c) => ({ c, n: first.split(c).length })).sort((a, b) => b.n - a.n)[0].c;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') cell += s[++i];
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell.trim()) {
      quoted = true;
      cell = "";
    } else if (c === sep) {
      row.push(cell);
      cell = "";
    } else if (c === "\n") {
      rows.push([...row, cell]);
      row = [];
      cell = "";
    } else if (c !== "\r") cell += c;
  }
  rows.push([...row, cell]);
  return rows.map((r) => r.map((x) => x.trim()));
}

// ---------- Excel ----------

/** The named files inside a zip, unpacked. */
function unzip(zip: Buffer, wanted: (name: string) => boolean) {
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw badFile();
  const files = new Map<string, string>();
  let at = zip.readUInt32LE(end + 16);
  for (let n = zip.readUInt16LE(end + 10); n > 0; n--) {
    if (zip.readUInt32LE(at) !== 0x02014b50) throw badFile();
    const method = zip.readUInt16LE(at + 10);
    const size = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const name = zip.toString("utf8", at + 46, at + 46 + nameLength);
    const local = zip.readUInt32LE(at + 42);
    if (wanted(name)) {
      const from = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(from, from + size);
      files.set(name, (method === 0 ? data : inflateRawSync(data, { maxOutputLength: MAX_SHEET })).toString("utf8"));
    }
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return files;
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const plain = (xml: string) =>
  xml.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
    const code = hex ? parseInt(hex, 16) : dec ? Number(dec) : 0;
    return code ? (code <= 0x10ffff ? String.fromCodePoint(code) : "") : (NAMED[name] ?? all);
  });
/** All the text runs in a piece of XML, without the phonetic hints Excel adds to some languages. */
const texts = (xml: string) => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => plain(m[1])).join("");

function xlsxRows(zip: Buffer): string[][] {
  const files = unzip(zip, (n) => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const sheet = [...files].filter(([n]) => n.includes("worksheets")).sort(([a], [b]) => a.length - b.length || a.localeCompare(b))[0]?.[1];
  if (!sheet) throw badFile();
  const shared = [...(files.get("xl/sharedStrings.xml") ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]));
  return [...sheet.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)].map(([, body = ""]) => {
    const row: string[] = [];
    for (const [, attrs, inner = ""] of body.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const letters = /\br="([A-Z]+)\d+"/.exec(attrs)?.[1];
      const col = letters ? [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : row.length;
      if (col >= MAX_COLUMNS) continue;
      const type = /\bt="(\w+)"/.exec(attrs)?.[1];
      const v = plain(/<v>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? "");
      while (row.length < col) row.push("");
      row[col] = (type === "s" ? (shared[Number(v)] ?? "") : type === "inlineStr" ? texts(inner) : type === "b" ? (v === "1" ? "yes" : "no") : type === "e" ? "" : v).trim();
    }
    return row;
  });
}

/** For the download: opens in Excel with Telugu intact, and never runs as a formula. */
export function toCsv(rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    const s = typeof v === "string" && /^[=+\-@]/.test(v) ? `'${v}` : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
