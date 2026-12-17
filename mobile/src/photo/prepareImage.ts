import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { deleteTempFile, fileSize, toFileUri } from './tempFiles';

// The backend accepts JPEG or PNG up to 5 MB.
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

// Tried in order until the JPEG fits. 2000 px on the long side keeps small
// print readable for OCR.
const ATTEMPTS = [
  { longSide: 2000, compress: 0.8 },
  { longSide: 1600, compress: 0.65 },
  { longSide: 1200, compress: 0.5 },
];

export class ImagePrepareError extends Error {}

/**
 * Re-encodes any image (camera, gallery or shared; HEIC, WebP, PNG...) as a
 * JPEG no larger than 2000 px on its long side and 5 MB. Returns the URI of
 * a new temporary file in the cache folder; the caller deletes it.
 */
export async function prepareImageForUpload(sourceUri: string): Promise<string> {
  for (const { longSide, compress } of ATTEMPTS) {
    const context = ImageManipulator.manipulate(toFileUri(sourceUri), {
      maxWidth: longSide,
      maxHeight: longSide,
    });
    let savedUri: string;
    try {
      const image = await context.renderAsync();
      try {
        savedUri = (await image.saveAsync({ format: SaveFormat.JPEG, compress })).uri;
      } finally {
        image.release();
      }
    } catch {
      throw new ImagePrepareError("Couldn't open that image. Please try another one.");
    } finally {
      context.release();
    }
    const size = fileSize(savedUri);
    if (size !== null && size <= MAX_UPLOAD_BYTES) return savedUri;
    deleteTempFile(savedUri);
  }
  throw new ImagePrepareError('That photo is too large. Please try a smaller one.');
}
