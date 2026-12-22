// Stored photos: checks what is uploaded, and who may see it. The phones shrink a photo before
// sending it, so files are small. They live in our own database (store/partners-postgres.ts).
import { randomBytes } from "node:crypto";
import { getStore } from "./db";
import { ApiError } from "./http";
import { setShopPicture } from "./stores";
import type { StoredFile } from "./store/partners-types";

const MAX_BYTES = 2_000_000;
// Supabase's free plan holds 500 MB in all. Orders must still fit when people upload a lot.
const MAX_TOTAL = 350_000_000;
const PER_SHOP = 400;

/** Only real JPEG, PNG and WebP pictures, going by the first bytes and not by what the sender says. */
function pictureType(b: Buffer) {
  if (b.length > 100) {
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
    if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
    if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  }
  throw new ApiError(400, "bad_photo", "Send a photo (JPG, PNG or WebP).");
}

/** `data`: the picture as base64, with or without "data:image/jpeg;base64," in front. */
export async function savePhoto(owner: string, data: unknown, opts: { public: boolean; maxFiles?: number }): Promise<string> {
  if (typeof data !== "string" || !data) throw new ApiError(400, "missing_field", "data is required: the photo as base64.");
  if (data.length > MAX_BYTES * 1.4) throw new ApiError(413, "photo_too_big", "This photo is too big. Send a smaller one (up to 2 MB).");
  const bytes = Buffer.from(data.replace(/^data:[^,]*,/, ""), "base64");
  if (bytes.length > MAX_BYTES) throw new ApiError(413, "photo_too_big", "This photo is too big. Send a smaller one (up to 2 MB).");
  const type = pictureType(bytes);
  const id = randomBytes(18).toString("base64url");
  const done = await getStore().addFile({ id, owner, public: opts.public, type, size: bytes.length, at: Date.now(), data: bytes }, { maxFiles: opts.maxFiles ?? PER_SHOP, maxTotal: MAX_TOTAL });
  if (done === "too_many") throw new ApiError(409, "too_many_photos", "Too many photos. Remove some first.");
  if (done === "full") throw new ApiError(507, "storage_full", "There is no room for more photos right now. Please tell Pakkinti Basket.");
  return id;
}

export function photoResponse(f: StoredFile, cache: string) {
  return new Response(new Uint8Array(f.data), {
    headers: { "content-type": f.type, "content-length": String(f.data.length), "cache-control": cache, "content-security-policy": "default-src 'none'", "x-content-type-options": "nosniff" },
  });
}

// ---------- A shop's own pictures (logo, shop, items): public ----------

const ownerOf = (storeId: string) => `store:${storeId}`;

export const saveShopPhoto = (storeId: string, data: unknown) => savePhoto(ownerOf(storeId), data, { public: true });

/** Checks a photo id sent with an item or shop: "" takes the photo off, otherwise it must be this shop's own upload. */
export async function shopPhoto(storeId: string, v: unknown, field = "photo"): Promise<string> {
  if (v === "" || v === null) return "";
  const f = typeof v === "string" ? await getStore().fileMeta(v) : null;
  if (!f || !f.public || f.owner !== ownerOf(storeId)) throw new ApiError(400, "bad_photo", `${field} is not a photo of this shop. Upload it first.`);
  return f.id;
}

/** The old picture, once another one or none has taken its place. */
export async function dropPhoto(storeId: string, id: string | undefined, now: string | undefined) {
  if (!id || id === now) return;
  const f = await getStore().fileMeta(id);
  if (f?.owner === ownerOf(storeId)) await getStore().deleteFiles([id]);
}

/** Sets or clears a shop's logo or photo (whichever is in `body`) and deletes the one it replaces. */
export async function setShopPictures(storeId: string, body: Record<string, unknown>) {
  for (const which of ["logo", "photo"] as const) {
    if (body[which] === undefined) continue;
    const id = await shopPhoto(storeId, body[which], which);
    await dropPhoto(storeId, await setShopPicture(storeId, which, id), id);
  }
}

export const giveToShop = (storeId: string, ids: string[]) => getStore().moveFiles(ids, { owner: ownerOf(storeId), public: true });
