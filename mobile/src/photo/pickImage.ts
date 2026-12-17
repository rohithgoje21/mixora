import * as ImagePicker from 'expo-image-picker';

export type PickOutcome =
  | { status: 'picked'; uri: string }
  | { status: 'canceled' }
  | { status: 'denied'; canAskAgain: boolean };

// The cropper lets the user cut the photo down to just the text.
const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: 'images',
  allowsEditing: true,
  quality: 0.9,
};

function toOutcome(result: ImagePicker.ImagePickerResult): PickOutcome {
  const asset = result.canceled ? undefined : result.assets[0];
  return asset ? { status: 'picked', uri: asset.uri } : { status: 'canceled' };
}

/** Asks for camera permission (only now, on tap), then opens the camera. */
export async function takePhoto(): Promise<PickOutcome> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return { status: 'denied', canAskAgain: permission.canAskAgain };
  return toOutcome(await ImagePicker.launchCameraAsync(OPTIONS));
}

/** Opens the system photo picker, which needs no storage permission. */
export async function chooseFromGallery(): Promise<PickOutcome> {
  return toOutcome(await ImagePicker.launchImageLibraryAsync(OPTIONS));
}
