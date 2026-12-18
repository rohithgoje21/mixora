// Every screen's strings, merged. Each area has its own file so they can
// be edited independently; keys are prefixed with the area name.
import type { AppLanguage } from '@/src/storage/types';
import { common } from './common';
import { media } from './media';
import { results } from './results';
import { translate } from './translate';

type Area = { en: Record<string, string>; hi: Record<string, string>; te: Record<string, string> };

export type StringKey =
  | keyof typeof common.en
  | keyof typeof translate.en
  | keyof typeof results.en
  | keyof typeof media.en;

const areas: Area[] = [common, translate, results, media];

function merge(language: AppLanguage): Partial<Record<StringKey, string>> {
  return Object.assign({}, ...areas.map((area) => area[language]));
}

export const dictionaries = {
  en: merge('en') as Record<StringKey, string>,
  hi: merge('hi'),
  te: merge('te'),
};
