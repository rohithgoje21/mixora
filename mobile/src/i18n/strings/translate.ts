// Strings for the "translate" area. Keys start with "translate.".
const en = {} as const;

type Keys = keyof typeof en;

const hi: Partial<Record<Keys, string>> = {};

const te: Partial<Record<Keys, string>> = {};

export const translate = { en, hi, te };
