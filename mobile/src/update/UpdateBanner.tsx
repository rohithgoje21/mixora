import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { useThemeColor } from '@/src/components/Themed';
import { useT } from '@/src/i18n';
import { dismissUpdate, getUpdateForBanner, type AvailableUpdate } from '@/src/update/checkForUpdate';

/** "Mixora 2.0.1 is available" at the top of the Translate tab. */
export function UpdateBanner() {
  const t = useT();
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const card = useThemeColor({}, 'card');
  const tint = useThemeColor({}, 'tint');
  const primaryFill = useThemeColor({}, 'primary');
  const [update, setUpdate] = useState<AvailableUpdate | null>(null);

  useEffect(() => {
    // Dev builds share the release's version number; skip the noise there.
    if (__DEV__) return;
    let active = true;
    getUpdateForBanner().then((found) => {
      if (active) setUpdate(found);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!update) return null;

  async function handleDismiss() {
    if (!update) return;
    setUpdate(null);
    await dismissUpdate(update.version);
  }

  return (
    <View
      style={[styles.banner, { backgroundColor: card, borderColor: tint }]}
      accessibilityRole="alert">
      <Ionicons name="arrow-up-circle" size={22} color={tint} />
      <View style={styles.body}>
        <Text style={[styles.title, { color: text }]}>{t('translate.updateAvailable', { version: update.version })}</Text>
        <Text style={[styles.note, { color: mutedText }]}>
          {t('translate.updateNote')}
        </Text>
        <View style={styles.actions}>
          <Pressable
            onPress={() => Linking.openURL(update.pageUrl)}
            accessibilityRole="link"
            style={[styles.download, { backgroundColor: primaryFill }]}>
            <Text style={styles.downloadText}>{t('translate.download')}</Text>
          </Pressable>
          <Pressable onPress={handleDismiss} accessibilityRole="button" style={styles.notNow}>
            <Text style={{ color: mutedText, fontWeight: '600' }}>{t('translate.notNow')}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Floats over the bottom of the screen (above the tab bar), so the
  // screen's content doesn't jump down when the check finishes.
  banner: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 12,
    zIndex: 10,
    elevation: 8,
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  body: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  note: {
    fontSize: 12,
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  download: {
    borderRadius: 8,
    paddingHorizontal: 16,
    minHeight: 40,
    justifyContent: 'center',
  },
  downloadText: {
    color: '#fff',
    fontWeight: '700',
  },
  notNow: {
    paddingHorizontal: 12,
    minHeight: 40,
    justifyContent: 'center',
  },
});
