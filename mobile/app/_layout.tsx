import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useEffect } from 'react';

import { useColorScheme } from '@/src/components/useColorScheme';
import { ThemePreferenceProvider } from '@/src/hooks/ThemePreferenceContext';
import { loadAppLanguage } from '@/src/i18n';
import { ShareIntentHandler } from '@/src/share/ShareIntentHandler';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  useEffect(() => {
    loadAppLanguage();
  }, []);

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
        <Stack.Screen name="photo" options={{ title: 'Photo translation' }} />
        <Stack.Screen name="document" options={{ title: 'Document translation' }} />
        <Stack.Screen name="conversation" options={{ headerShown: false }} />
      </Stack>
      <ShareIntentHandler />
    </ThemeProvider>
  );
}
