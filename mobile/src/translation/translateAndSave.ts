import { ApiError, translate } from '@/src/api/client';
import type { TranslateResult } from '@/src/api/types';
import { addHistoryEntry } from '@/src/storage/history';
import { hasReachedDailyLimit, recordTranslation } from '@/src/storage/usage';

export const MAX_INPUT_LENGTH = 5000;

export type TranslationOutcome =
  | { status: 'success'; result: TranslateResult }
  | { status: 'limit-reached' }
  | { status: 'error'; message: string };

/**
 * The one path every translation takes, whichever screen starts it: checks
 * the daily limit, translates, counts it, and saves it to History.
 */
export async function translateAndSave(request: {
  text: string;
  targetLanguage: string;
  targetBcp47: string;
  backendUrlOverride: string | null;
}): Promise<TranslationOutcome> {
  if (await hasReachedDailyLimit()) return { status: 'limit-reached' };

  try {
    const result = await translate(request.text, request.targetLanguage, request.backendUrlOverride);
    await recordTranslation();
    await addHistoryEntry({
      inputText: request.text,
      targetLanguage: request.targetLanguage,
      targetBcp47: request.targetBcp47,
      result,
    });
    return { status: 'success', result };
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof ApiError ? err.message : 'Something went wrong.',
    };
  }
}
