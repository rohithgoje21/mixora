import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, extractImageText } from '@/src/api/client';
import { useThemeColor } from '@/src/components/Themed';
import { ActionButton } from '@/src/photo/ActionButton';
import { chooseFromGallery, takePhoto, type PickOutcome } from '@/src/photo/pickImage';
import { ImagePrepareError, prepareImageForUpload } from '@/src/photo/prepareImage';
import { deleteTempFile } from '@/src/photo/tempFiles';
import { useServerFeature } from '@/src/photo/useServerFeature';
import { deliverIncomingText } from '@/src/share/incomingText';
import { getSettings } from '@/src/storage/settings';

type Status = 'choose' | 'reading' | 'edit' | 'empty' | 'error';

export default function PhotoScreen() {
  const background = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  const tint = useThemeColor({}, 'tint');
  const danger = useThemeColor({}, 'danger');

  // `uri`: an image shared into Mixora. `target`: chosen on the Translate tab.
  const params = useLocalSearchParams<{ uri?: string; target?: string }>();
  const { available, recheck } = useServerFeature('ocr');

  const [status, setStatus] = useState<Status>('choose');
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [extracted, setExtracted] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showSettingsLink, setShowSettingsLink] = useState(false);

  // Temp files this screen created; all deleted when it closes.
  const tempFiles = useRef(new Set<string>());
  // Ignores a slow earlier upload once the user has picked another photo.
  const runId = useRef(0);
  const handledSharedUri = useRef<string | null>(null);

  useEffect(() => {
    const files = tempFiles.current;
    return () => {
      runId.current += 1;
      files.forEach(deleteTempFile);
      files.clear();
    };
  }, []);

  function forgetFile(uri: string | null) {
    if (!uri) return;
    deleteTempFile(uri);
    tempFiles.current.delete(uri);
  }

  async function readText(uploadUri: string, run: number) {
    setStatus('reading');
    setErrorMessage(null);
    try {
      const settings = await getSettings();
      const result = await extractImageText(
        { uri: uploadUri, name: 'photo.jpg', mimeType: 'image/jpeg' },
        params.target ?? settings.defaultLanguage,
        settings.backendUrlOverride
      );
      if (run !== runId.current) return;
      const found = result.extracted_text.trim();
      setExtracted(found);
      setStatus(found ? 'edit' : 'empty');
    } catch (err) {
      if (run !== runId.current) return;
      setErrorMessage(
        err instanceof ApiError ? err.message : "Couldn't read that photo. Please try again."
      );
      setStatus('error');
    }
  }

  // `ownsSource`: the file came from our own camera/picker call, so it's a
  // cache copy we may delete. A shared image belongs to the sharing app.
  async function processImage(sourceUri: string, ownsSource: boolean) {
    const run = ++runId.current;
    forgetFile(previewUri);
    setPreviewUri(null);
    setExtracted('');
    setNotice(null);
    setStatus('reading');
    setErrorMessage(null);
    let prepared: string;
    try {
      prepared = await prepareImageForUpload(sourceUri);
    } catch (err) {
      if (ownsSource) deleteTempFile(sourceUri);
      if (run !== runId.current) return;
      setErrorMessage(
        err instanceof ImagePrepareError ? err.message : "Couldn't open that image."
      );
      setStatus('error');
      return;
    }
    if (ownsSource) deleteTempFile(sourceUri);
    tempFiles.current.add(prepared);
    if (run !== runId.current) {
      forgetFile(prepared);
      return;
    }
    setPreviewUri(prepared);
    await readText(prepared, run);
  }

  async function handlePick(pick: () => Promise<PickOutcome>) {
    setNotice(null);
    setShowSettingsLink(false);
    let outcome: PickOutcome;
    try {
      outcome = await pick();
    } catch {
      setNotice("Couldn't open the camera or gallery. Please try again.");
      return;
    }
    if (outcome.status === 'denied') {
      setNotice(
        outcome.canAskAgain
          ? 'Mixora needs the camera to take a photo of the text. You can also choose a photo from your gallery.'
          : 'Camera access is turned off for Mixora. Turn it on in your phone’s Settings, or choose a photo from your gallery.'
      );
      setShowSettingsLink(!outcome.canAskAgain);
      return;
    }
    if (outcome.status === 'picked') await processImage(outcome.uri, true);
  }

  function chooseAnother() {
    runId.current += 1;
    forgetFile(previewUri);
    setPreviewUri(null);
    setExtracted('');
    setErrorMessage(null);
    setStatus('choose');
  }

  function handleRetry() {
    if (previewUri) {
      readText(previewUri, ++runId.current);
    } else if (params.uri && handledSharedUri.current === params.uri) {
      processImage(params.uri, false);
    } else {
      chooseAnother();
    }
  }

  function handleTranslate() {
    const textToTranslate = extracted.trim();
    if (!textToTranslate) return;
    deliverIncomingText({ text: textToTranslate, target: params.target });
    // Back to the Translate tab, which translates the text straight away.
    router.dismissTo('/');
  }

  // An image shared into Mixora: start reading it as soon as the server
  // says photo translation is available.
  const startSharedImage = useEffectEvent((uri: string) => {
    if (handledSharedUri.current === uri) return;
    handledSharedUri.current = uri;
    processImage(uri, false);
  });

  useEffect(() => {
    if (available && params.uri) startSharedImage(params.uri);
  }, [available, params.uri]);

  const canEdit = status === 'edit';

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: background }]} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          {available === null && (
            <View style={styles.centered}>
              <ActivityIndicator color={tint} />
              <Text style={[styles.muted, { color: mutedText }]}>Checking the server…</Text>
            </View>
          )}

          {available === false && (
            <View style={[styles.box, { borderColor: border, backgroundColor: card }]}>
              <Text style={[styles.body, { color: text }]}>
                Photo translation isn’t available on this server right now.
              </Text>
              <Pressable
                onPress={recheck}
                accessibilityRole="button"
                accessibilityLabel="Check again"
                style={styles.linkButton}>
                <Text style={[styles.linkLabel, { color: tint }]}>Check again</Text>
              </Pressable>
            </View>
          )}

          {available && status === 'choose' && (
            <>
              <Text style={[styles.intro, { color: mutedText }]}>
                Take or choose a photo of text — a sign, a letter, a menu. You can crop it to just
                the text.
              </Text>
              <ActionButton
                icon="camera-outline"
                label="Take photo"
                onPress={() => handlePick(takePhoto)}
                primary
              />
              <ActionButton
                icon="images-outline"
                label="Choose from gallery"
                onPress={() => handlePick(chooseFromGallery)}
              />
              {notice && (
                <View style={[styles.box, { borderColor: border }]}>
                  <Text style={[styles.body, { color: text }]}>{notice}</Text>
                  {showSettingsLink && (
                    <Pressable
                      onPress={() => Linking.openSettings()}
                      accessibilityRole="button"
                      accessibilityLabel="Open phone settings"
                      style={styles.linkButton}>
                      <Text style={[styles.linkLabel, { color: tint }]}>Open Settings</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </>
          )}

          {available && status !== 'choose' && previewUri && (
            <Image
              source={{ uri: previewUri }}
              style={[styles.preview, { backgroundColor: card, borderColor: border }]}
              resizeMode="contain"
              accessibilityLabel="Photo preview"
            />
          )}

          {available && status === 'reading' && (
            <View style={styles.centered}>
              <ActivityIndicator color={tint} />
              <Text style={[styles.muted, { color: mutedText }]}>Reading text…</Text>
            </View>
          )}

          {available && canEdit && (
            <>
              <Text style={[styles.hint, { color: mutedText }]}>
                Check the text and fix any mistakes.
              </Text>
              <TextInput
                value={extracted}
                onChangeText={setExtracted}
                multiline
                scrollEnabled={false}
                textAlignVertical="top"
                placeholder="Text from the photo"
                placeholderTextColor={mutedText}
                accessibilityLabel="Text found in the photo"
                style={[
                  styles.editor,
                  { color: text, borderColor: border, backgroundColor: card },
                ]}
              />
            </>
          )}

          {available && status === 'empty' && (
            <View style={[styles.box, { borderColor: border }]}>
              <Text style={[styles.body, { color: text }]}>
                No text was found in this photo. Try a sharper, closer photo of the text.
              </Text>
              <ActionButton icon="refresh" label="Try another photo" onPress={chooseAnother} />
            </View>
          )}

          {available && status === 'error' && (
            <View style={[styles.box, { borderColor: danger }]}>
              <Text style={[styles.body, { color: danger }]}>{errorMessage}</Text>
              <View style={styles.row}>
                <Pressable
                  onPress={handleRetry}
                  accessibilityRole="button"
                  accessibilityLabel="Retry"
                  style={styles.linkButton}>
                  <Text style={[styles.linkLabel, { color: tint }]}>Retry</Text>
                </Pressable>
                <Pressable
                  onPress={chooseAnother}
                  accessibilityRole="button"
                  accessibilityLabel="Choose another photo"
                  style={styles.linkButton}>
                  <Text style={[styles.linkLabel, { color: tint }]}>Choose another photo</Text>
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>

        {available && canEdit && (
          <View style={[styles.footer, { borderColor: border, backgroundColor: background }]}>
            <Pressable
              onPress={chooseAnother}
              accessibilityRole="button"
              accessibilityLabel="Retake or choose another photo"
              style={[styles.footerButton, styles.secondaryButton, { borderColor: border }]}>
              <Ionicons name="camera-reverse-outline" size={20} color={tint} />
              <Text style={[styles.secondaryLabel, { color: tint }]} numberOfLines={1}>
                Retake / choose another
              </Text>
            </Pressable>
            <Pressable
              onPress={handleTranslate}
              disabled={!extracted.trim()}
              accessibilityRole="button"
              accessibilityLabel="Translate"
              accessibilityState={{ disabled: !extracted.trim() }}
              style={[
                styles.footerButton,
                { backgroundColor: tint },
                !extracted.trim() && styles.disabled,
              ]}>
              <Text style={styles.primaryLabel}>Translate</Text>
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 32, gap: 16 },
  centered: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  muted: { fontSize: 15 },
  intro: { fontSize: 15, lineHeight: 21 },
  body: { fontSize: 15, lineHeight: 21 },
  box: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
  linkButton: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  linkLabel: { fontSize: 15, fontWeight: '700' },
  preview: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  hint: { fontSize: 14 },
  editor: {
    minHeight: 160,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    lineHeight: 22,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
  },
  secondaryButton: { borderWidth: 1 },
  secondaryLabel: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
  primaryLabel: { color: '#fff', fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
