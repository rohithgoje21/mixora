import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { UploadFile } from '@/src/api/types';
import { deleteTempFile, fileSize } from '@/src/photo/tempFiles';

// The backend accepts documents up to 10 MB.
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf',
  docx: DOCX_MIME,
  txt: 'text/plain',
};

export type PickedDocument =
  | { status: 'picked'; file: UploadFile }
  | { status: 'canceled' }
  | { status: 'rejected'; message: string };

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/** Opens the system file picker for a PDF, DOCX or TXT file (a cache copy). */
export async function pickDocument(): Promise<PickedDocument> {
  const result = await DocumentPicker.getDocumentAsync({
    type: Object.values(MIME_BY_EXTENSION),
    copyToCacheDirectory: true,
    multiple: false,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return { status: 'canceled' };

  // Some file providers ignore the type filter, so check again here.
  const byExtension = MIME_BY_EXTENSION[extensionOf(asset.name)];
  const mimeType =
    asset.mimeType && Object.values(MIME_BY_EXTENSION).includes(asset.mimeType)
      ? asset.mimeType
      : byExtension;
  if (!mimeType) {
    deleteTempFile(asset.uri);
    return { status: 'rejected', message: 'Please choose a PDF, Word (.docx) or text (.txt) file.' };
  }

  const size = asset.size ?? fileSize(asset.uri);
  if (size !== null && size > MAX_DOCUMENT_BYTES) {
    deleteTempFile(asset.uri);
    return {
      status: 'rejected',
      message: 'That file is larger than 10 MB. Please choose a smaller document.',
    };
  }
  return { status: 'picked', file: { uri: asset.uri, name: asset.name, mimeType } };
}

// Exported .docx files live here until the next export or until the
// document screen closes.
function exportDirectory(): Directory {
  return new Directory(Paths.cache, 'mixora-documents');
}

/** Deletes previously exported .docx files. Never throws. */
export function clearExportedDocuments() {
  try {
    const directory = exportDirectory();
    if (directory.exists) directory.delete();
  } catch {
    // Best effort; the OS clears the cache folder eventually anyway.
  }
}

function safeFileName(name: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (cleaned || 'Translation').slice(0, 80);
}

/** Writes the .docx bytes to a cache file and opens the share sheet to save or open it. */
export async function shareDocx(bytes: ArrayBuffer, baseName: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing files isn’t available on this phone.');
  }
  clearExportedDocuments();
  const directory = exportDirectory();
  directory.create({ intermediates: true, idempotent: true });
  const file = new File(directory, `${safeFileName(baseName)}.docx`);
  file.create({ overwrite: true });
  await file.write(new Uint8Array(bytes));
  await Sharing.shareAsync(file.uri, {
    mimeType: DOCX_MIME,
    dialogTitle: 'Save or open the translated document',
  });
}
