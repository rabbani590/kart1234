// Photos sent with a complaint or a refund request: picked, made small, and shown only to the person who sent them.
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

const LONG_SIDE = 1280;

/** Smaller than 2 MB, which is the most the server takes for one photo. */
async function shrink(a: ImagePicker.ImagePickerAsset): Promise<string> {
  const job = ImageManipulator.manipulate(a.uri);
  if (Math.max(a.width, a.height) > LONG_SIDE) job.resize(a.width >= a.height ? { width: LONG_SIDE } : { height: LONG_SIDE });
  const image = await job.renderAsync();
  const small = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!small.base64) throw new Error("no photo data");
  return `data:image/jpeg;base64,${small.base64.replace(/^data:.*?,/, "")}`;
}

/** Up to `room` photos as data: addresses, or an error to show. */
export async function pickPhotos(from: "camera" | "gallery", room: number): Promise<{ photos: string[]; error?: string }> {
  try {
    if (from === "camera") {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) return { photos: [], error: "Allow the camera for Pakkinti Basket in your phone's settings, or pick a photo from the gallery." };
    }
    const r = await (from === "camera"
      ? ImagePicker.launchCameraAsync({ mediaTypes: ["images"] })
      : ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: room > 1, selectionLimit: room }));
    if (r.canceled) return { photos: [] };
    return { photos: await Promise.all(r.assets.slice(0, room).map(shrink)) };
  } catch {
    return { photos: [], error: "We couldn't open that photo. Please try another one." };
  }
}
