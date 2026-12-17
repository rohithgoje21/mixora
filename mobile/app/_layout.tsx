import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';

import { useColorScheme } from '@/src/components/useColorScheme';
import { ThemePreferenceProvider } from '@/src/hooks/ThemePreferenceContext';
import { ShareIntentHandler } from '@/src/share/ShareIntentHandler';

export { ErrorBoundary } from 'expo-router';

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
        <Stack.Screen name="photo" options={{ title: 'Photo translation' }} />
        <Stack.Screen name="document" options={{ title: 'Document translation' }} />
        <Stack.Screen name="conversation" options={{ headerShown: false }} />
      </Stack>
      <ShareIntentHandler />
    </ThemeProvider>
  );
}
