import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { deleteTempFile } from '@/src/photo/tempFiles';
import { getHistory, saveHistory } from './history';
import type { HistoryEntry } from './types';

// A backup is plain JSON the user keeps (Drive, Files, email...), so a new
// phone can get its History and saved translations back.
type BackupFile = {
  app: 'mixora';
  kind: 'history-backup';
  version: 1;
  exportedAt: string;
  history: HistoryEntry[];
};

const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

export class BackupError extends Error {}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Writes History to a JSON file and opens the share sheet to keep it. */
export async function exportHistory(): Promise<number> {
  const history = await getHistory();
  if (history.length === 0) throw new BackupError('There is nothing in History to back up yet.');
  if (!(await Sharing.isAvailableAsync())) {
    throw new BackupError('Sharing files isn’t available on this phone.');
  }
  const backup: BackupFile = {
    app: 'mixora',
    kind: 'history-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    history,
  };
  const directory = new Directory(Paths.cache, 'backup');
  directory.create({ intermediates: true, idempotent: true });
  const file = new File(directory, `mixora-backup-${today()}.json`);
  file.create({ overwrite: true });
  await file.write(JSON.stringify(backup));
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Save your Mixora backup',
  });
  return history.length;
}

function isEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const e = value as Partial<HistoryEntry>;
  return (
    typeof e.id === 'string' &&
    typeof e.createdAt === 'string' &&
    typeof e.inputText === 'string' &&
    typeof e.targetLanguage === 'string' &&
    !!e.result &&
    typeof e.result.translation === 'string' &&
    Array.isArray(e.result.sentences)
  );
}

/** Lets the user pick a backup file and merges it into History.
 * Returns how many entries were added, or null if the user cancelled. */
export async function importHistory(): Promise<number | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return null;

  let parsed: unknown;
  try {
    if ((asset.size ?? 0) > MAX_BACKUP_BYTES) throw new BackupError('That file is too large.');
    parsed = JSON.parse(await new File(asset.uri).text());
  } catch (err) {
    if (err instanceof BackupError) throw err;
    throw new BackupError('That file isn’t a Mixora backup.');
  } finally {
    deleteTempFile(asset.uri);
  }

  const backup = parsed as Partial<BackupFile>;
  if (backup?.app !== 'mixora' || backup.kind !== 'history-backup' || !Array.isArray(backup.history)) {
    throw new BackupError('That file isn’t a Mixora backup.');
  }

  const existing = await getHistory();
  const byId = new Map(existing.map((e) => [e.id, e]));
  let added = 0;
  for (const entry of backup.history.filter(isEntry)) {
    const current = byId.get(entry.id);
    if (current) {
      // Already here: keep it, but don't lose a star from the backup.
      if (entry.favourite && !current.favourite) byId.set(entry.id, { ...current, favourite: true });
    } else {
      byId.set(entry.id, { ...entry, favourite: !!entry.favourite });
      added += 1;
    }
  }
  const merged = [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  await saveHistory(merged);
  return added;
}
