// Strings for the "results" area. Keys start with "results.".
const en = {} as const;

type Keys = keyof typeof en;

const hi: Partial<Record<Keys, string>> = {};

const te: Partial<Record<Keys, string>> = {};

export const results = { en, hi, te };
