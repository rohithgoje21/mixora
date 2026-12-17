/**
 * Every language always gets the same colour, in both light and dark mode.
 * The 17 supported languages get a hand-picked hue; anything else (a source
 * source language the model detects that isn't one of our targets) still gets a
 * consistent colour, derived from its name.
 */

const LANGUAGE_HUES: Record<string, number> = {
  English: 210,
  Telugu: 15,
  Hindi: 340,
  Tamil: 265,
  Kannada: 95,
  Malayalam: 180,
  Marathi: 32,
  Bengali: 300,
  Gujarati: 55,
  Urdu: 150,
  Spanish: 0,
  French: 225,
  German: 45,
  Japanese: 320,
  'Chinese (Simplified)': 10,
  Korean: 190,
  Arabic: 120,
};

function hashHue(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % 360;
  }
  return hash;
}

function hueFor(name: string): number {
  return LANGUAGE_HUES[name] ?? hashHue(name);
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (n: number) =>
    Math.round(255 * n)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

export type LanguageColor = {
  background: string;
  foreground: string;
  dot: string;
};

export function getLanguageColor(name: string, scheme: 'light' | 'dark'): LanguageColor {
  const hue = hueFor(name);
  if (scheme === 'light') {
    return {
      background: hslToHex(hue, 70, 93),
      foreground: hslToHex(hue, 55, 30),
      dot: hslToHex(hue, 65, 45),
    };
  }
  return {
    background: hslToHex(hue, 35, 20),
    foreground: hslToHex(hue, 70, 80),
    dot: hslToHex(hue, 65, 62),
  };
}
