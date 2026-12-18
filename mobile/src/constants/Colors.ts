const tintColorLight = '#2f6fed';
const tintColorDark = '#6ea8fe';

export default {
  light: {
    text: '#15181f',
    mutedText: '#5b6472',
    background: '#ffffff',
    card: '#f5f6f8',
    border: '#e2e5ea',
    tint: tintColorLight,
    // Fill for buttons with white text on them (tint is too light in dark mode).
    primary: '#2f6fed',
    tabIconDefault: '#9aa3b2',
    tabIconSelected: tintColorLight,
    danger: '#d1392f',
    success: '#1f8a4c',
  },
  dark: {
    text: '#f2f3f5',
    mutedText: '#a7afbd',
    background: '#0f1115',
    card: '#1a1d23',
    border: '#2a2e36',
    tint: tintColorDark,
    primary: '#2f6fed',
    tabIconDefault: '#6b7383',
    tabIconSelected: tintColorDark,
    danger: '#ff6b60',
    success: '#4ad07f',
  },
};
