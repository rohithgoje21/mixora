import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';

export { ErrorBoundary } from 'expo-router';

import { useColorScheme } from '@/src/components/useColorScheme';
import { ThemePreferenceProvider } from '@/src/hooks/ThemePreferenceContext';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <ThemePreferenceProvider>
      <RootLayoutNav />
    </ThemePreferenceProvider>
  );
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}
