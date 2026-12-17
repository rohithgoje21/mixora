import { File, Paths } from 'expo-file-system';

/** Turns a bare path (as some share intents give) into a file:// URI. */
export function toFileUri(uriOrPath: string): string {
  return uriOrPath.startsWith('/') ? `file://${uriOrPath}` : uriOrPath;
}

// "file:///a/b" and "file:/a/b" are the same file.
function toPath(uri: string): string {
  return uri.replace(/^file:\/*/, '/');
}

/**
 * Deletes a temporary file, but only if it is inside the app's cache folder,
 * so a user's own file is never touched. Never throws.
 */
export function deleteTempFile(uri: string | null | undefined) {
  if (!uri) return;
  try {
    if (!toPath(uri).startsWith(toPath(Paths.cache.uri))) return;
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Best effort: the OS clears the cache folder eventually anyway.
  }
}

/** Size in bytes of a local file, or null if it can't be read. */
export function fileSize(uri: string): number | null {
  try {
    const file = new File(uri);
    return file.exists ? file.size : null;
  } catch {
    return null;
  }
}
