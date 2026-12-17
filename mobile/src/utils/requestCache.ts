import AsyncStorage from '@react-native-async-storage/async-storage';

// Caches answers for alternatives and word-by-word lookups, so asking again
// for the same sentence doesn't spend another free-tier request.

const session = new Map<string, unknown>();
const MAX_PERSISTED = 300;
const INDEX_KEY = 'mixora:cache-index';

/** Session-only cache (cleared when the app restarts). */
export async function cachedInSession<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (session.has(key)) return session.get(key) as T;
  const value = await load();
  session.set(key, value);
  return value;
}

/** Cache kept on the phone across restarts, capped at MAX_PERSISTED entries. */
export async function cachedOnPhone<T>(key: string, load: () => Promise<T>): Promise<T> {
  const storageKey = `mixora:cache:${key}`;
  if (session.has(key)) return session.get(key) as T;
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (raw) {
      const value = JSON.parse(raw) as T;
      session.set(key, value);
      return value;
    }
  } catch {
    // A broken cache entry is just a miss.
  }
  const value = await load();
  session.set(key, value);
  await persist(storageKey, value);
  return value;
}

async function persist(storageKey: string, value: unknown) {
  try {
    const index = JSON.parse((await AsyncStorage.getItem(INDEX_KEY)) ?? '[]') as string[];
    const updated = [storageKey, ...index.filter((k) => k !== storageKey)];
    const evicted = updated.slice(MAX_PERSISTED);
    await AsyncStorage.setItem(storageKey, JSON.stringify(value));
    await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(updated.slice(0, MAX_PERSISTED)));
    if (evicted.length) await AsyncStorage.multiRemove(evicted);
  } catch {
    // Caching is best-effort.
  }
}
