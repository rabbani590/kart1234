// Read a photo of a shopping list in the browser (no server): tesseract.js OCR in English and Telugu.
// The reader (about 3 MB) and the language files (eng 3 MB, tel 1.7 MB) download from the jsDelivr CDN
// the first time, then the browser keeps them. Printed and neat block letters read well; joined-up
// handwriting often doesn't, so the review screen always lets the shopper fix each line.

export type ScanStage = "loading" | "reading";
export type ScanProgress = { stage: ScanStage; pct: number };
export type ScanLang = "eng" | "tel";

// Shrink big phone photos, turn them grey and stretch the contrast so pen strokes stand out.
async function prepare(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const longest = Math.max(bmp.width, bmp.height);
  const scale = longest > 2000 ? 2000 / longest : longest < 1000 ? 1000 / longest : 1;
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const grey = new Uint8ClampedArray(w * h);
  const hist = new Array(256).fill(0);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    grey[j] = g;
    hist[grey[j]]++;
  }
  // Stretch between the 2nd and 98th percentile (ignores shadows and glare).
  const cut = (p: number) => {
    let n = 0;
    for (let v = 0; v < 256; v++) if ((n += hist[v]) >= w * h * p) return v;
    return 255;
  };
  // A short list is nearly all paper: keep a wide range, or the paper itself would turn black.
  const hi = Math.max(120, cut(0.98));
  const lo = Math.min(hi - 120, cut(0.02));
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    const v = ((grey[j] - lo) * 255) / (hi - lo);
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export async function readListPhoto(
  file: Blob,
  langs: ScanLang[],
  onProgress: (p: ScanProgress) => void,
): Promise<string> {
  onProgress({ stage: "loading", pct: 0 });
  const [{ createWorker }, canvas] = await Promise.all([import("tesseract.js"), prepare(file)]);
  const worker = await createWorker(langs, 1, {
    logger: (m) => {
      if (m.status === "recognizing text") onProgress({ stage: "reading", pct: Math.round(m.progress * 100) });
      else if (/loading|initializ/.test(m.status)) onProgress({ stage: "loading", pct: Math.round(m.progress * 100) });
    },
  });
  try {
    // A list is a column of short lines: treat the photo as one block of text.
    await worker.setParameters({ tessedit_pageseg_mode: "6" as never, preserve_interword_spaces: "1" });
    const { data } = await worker.recognize(canvas);
    return data.text ?? "";
  } finally {
    await worker.terminate();
  }
}
