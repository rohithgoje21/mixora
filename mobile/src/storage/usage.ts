import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'mixed-translator:daily-usage';
export const DAILY_LIMIT = 50;

function today(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

async function readRecord(): Promise<{ date: string; count: number }> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return { date: today(), count: 0 };
  try {
    const parsed = JSON.parse(raw) as { date: string; count: number };
    return parsed.date === today() ? parsed : { date: today(), count: 0 };
  } catch {
    return { date: today(), count: 0 };
  }
}

export async function getTodaysUsage(): Promise<{ count: number; limit: number }> {
  const record = await readRecord();
  return { count: record.count, limit: DAILY_LIMIT };
}

/** True if `needed` more translations (one per target language) won't fit today. */
export async function hasReachedDailyLimit(needed = 1): Promise<boolean> {
  const { count } = await readRecord();
  return count + needed > DAILY_LIMIT;
}

export async function recordTranslation(count = 1): Promise<number> {
  const record = await readRecord();
  const updated = { date: record.date, count: record.count + count };
  await AsyncStorage.setItem(KEY, JSON.stringify(updated));
  return updated.count;
}
