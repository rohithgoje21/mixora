import { ApiError, translate, translateMulti } from '@/src/api/client';
import type { Tone, TranslateResult } from '@/src/api/types';
import { t } from '@/src/i18n';
import { addHistoryEntry } from '@/src/storage/history';
import { hasReachedDailyLimit, recordTranslation } from '@/src/storage/usage';

export const MAX_INPUT_LENGTH = 5000;

export type TranslationOutcome =
  | { status: 'success'; result: TranslateResult; results: TranslateResult[]; historyId: string }
  | { status: 'limit-reached' }
  | { status: 'error'; message: string };

/**
 * The one path every translation takes, whichever screen starts it: checks
 * the daily limit (one per target language), translates, counts it, and
 * saves it to History as one entry.
 */
export async function translateAndSave(request: {
  text: string;
  targetLanguages: string[];
  targetBcp47: string;
  backendUrlOverride: string | null;
  tone?: Tone;
  romanize?: boolean;
}): Promise<TranslationOutcome> {
  const targets = request.targetLanguages;
  if (await hasReachedDailyLimit(targets.length)) return { status: 'limit-reached' };

  const options = { tone: request.tone, romanize: request.romanize };
  try {
    const results =
      targets.length === 1
        ? [await translate(request.text, targets[0], request.backendUrlOverride, options)]
        : (await translateMulti(request.text, targets, request.backendUrlOverride, options)).results;
    await recordTranslation(targets.length);
    const historyId = await addHistoryEntry({
      inputText: request.text,
      targetBcp47: request.targetBcp47,
      results,
    });
    return { status: 'success', result: results[0], results, historyId };
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof ApiError ? err.message : t('common.somethingWrong'),
    };
  }
}
