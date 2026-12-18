// Strings for the "media" area. Keys start with "media.".
const en = {} as const;

type Keys = keyof typeof en;

const hi: Partial<Record<Keys, string>> = {};

const te: Partial<Record<Keys, string>> = {};

export const media = { en, hi, te };
