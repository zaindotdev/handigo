import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";

// Same limits as the server
export const MAX_FILES = 5;
export const MAX_BYTES = 10 * 1024 * 1024;

export type LocalFile = { uri: string; name: string; type: string; size?: number };
export type Source = "camera" | "photos" | "document";

const fromImage = (asset: ImagePicker.ImagePickerAsset, index: number): LocalFile => ({
  uri: asset.uri,
  name: asset.fileName ?? `photo-${Date.now()}-${index}.jpg`,
  type: asset.mimeType ?? "image/jpeg",
  size: asset.fileSize,
});

/** Resolves to "denied" when the camera permission is refused, [] when cancelled. */
export async function pickFiles(source: Source, room: number): Promise<LocalFile[] | "denied"> {
  if (source === "document") {
    const result = await DocumentPicker.getDocumentAsync({
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (result.canceled) return [];
    return result.assets.map((asset) => ({
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType ?? "application/octet-stream",
      size: asset.size,
    }));
  }

  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return "denied";
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 });
    return result.canceled ? [] : result.assets.map(fromImage);
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: true,
    selectionLimit: room,
    quality: 0.7,
  });
  return result.canceled ? [] : result.assets.map(fromImage);
}
