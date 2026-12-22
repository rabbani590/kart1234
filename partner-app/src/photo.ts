// Takes or picks one photo and makes it small, so it uploads on a slow connection. Saving it
// again also leaves out the place where it was taken, which phones hide inside pictures.
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

export type Photo = { data: string; uri: string }; // data: base64 for the server; uri: to show it right away
export const canUseCamera = Platform.OS !== "web"; // in a browser the file picker offers the camera itself

/** Null when the person closed the camera or gallery. `longest`: papers need more detail than item pictures. */
export async function takePhoto(from: "camera" | "gallery", longest = 1000): Promise<Photo | null> {
  if (from === "camera") {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) throw new Error("Allow the camera for this app in your phone's settings, or choose from the gallery.");
  }
  const open = from === "camera" ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const picked = await open({ mediaTypes: ["images"], quality: 1 });
  const a = picked.canceled ? null : picked.assets[0];
  if (!a) return null;
  try {
    const edit = ImageManipulator.manipulate(a.uri);
    if (Math.max(a.width, a.height) > longest) edit.resize(a.width > a.height ? { width: longest } : { height: longest });
    const small = await (await edit.renderAsync()).saveAsync({ base64: true, compress: 0.75, format: SaveFormat.JPEG });
    const data = small.base64!.replace(/^data:[^,]*,/, "");
    return { data, uri: `data:image/jpeg;base64,${data}` };
  } catch {
    throw new Error("This photo can't be opened. Take a new one, or choose another.");
  }
}
