"use client";

/** Makes a phone photo small enough to send: at most 1280 pixels, as a JPEG of a few hundred KB.
 *  Drawing it again also leaves out the place where it was taken, which phones hide inside pictures. */
export async function shrinkPhoto(file: File, longest = 1280): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, longest / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff"; // see-through pictures would turn black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    // The server refuses very big requests, so three photos together must stay well under 4 MB.
    let out = canvas.toDataURL("image/jpeg", 0.75);
    if (out.length > 900_000) out = canvas.toDataURL("image/jpeg", 0.5);
    return out;
  } catch {
    return null; // not a picture this browser can open
  } finally {
    URL.revokeObjectURL(url);
  }
}
