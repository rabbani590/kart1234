// Makes a photo from the computer or phone small enough to upload. Drawing it again also
// leaves out the place where it was taken, which phones hide inside pictures.
export async function shrinkPhoto(file: File, longest = 1000): Promise<string> {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new Error("This file is not a photo we can open. Use a JPG or PNG.");
  });
  const scale = Math.min(1, longest / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // see-through logos would turn black in a JPG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}
