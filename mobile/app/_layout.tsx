import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useEffect } from 'react';
import { setSystemBarsDark } from 'process-text-action';

import { useColorScheme } from '@/src/components/useColorScheme';
import { ThemePreferenceProvider } from '@/src/hooks/ThemePreferenceContext';
import { loadAppLanguage, useT } from '@/src/i18n';
import { ShareIntentHandler } from '@/src/share/ShareIntentHandler';
import { ToastHost } from '@/src/components/Toast';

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
  const t = useT();

  useEffect(() => {
    setSystemBarsDark(colorScheme === 'dark');
  }, [colorScheme]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="photo" options={{ title: t('screens.photoTitle') }} />
        <Stack.Screen name="document" options={{ title: t('screens.documentTitle') }} />
        <Stack.Screen name="conversation" options={{ headerShown: false }} />
      </Stack>
      <ShareIntentHandler />
      {/* Lifted above the tab bar (about 56 dp). */}
      <ToastHost bottomOffset={56} />
    </ThemeProvider>
  );
}
