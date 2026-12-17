import { useShareIntent } from 'expo-share-intent';
import { router, usePathname } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { Alert } from 'react-native';

import { deliverIncomingText } from './incomingText';

// Receives text or images shared into Mixora from other apps (Android
// share sheet), whether Mixora was closed or already open.
export function ShareIntentHandler() {
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent();
  const pathname = usePathname();

  const handleShare = useEffectEvent(() => {
    const image = shareIntent.files?.find((file) => file.mimeType?.startsWith('image/'));
    if (shareIntent.text) {
      deliverIncomingText({ text: shareIntent.text });
      if (pathname !== '/') router.navigate('/');
    } else if (image?.path) {
      router.push({ pathname: '/photo', params: { uri: image.path } });
    } else if (shareIntent.files?.length) {
      Alert.alert('Not supported', 'Mixora can translate shared text and photos.');
    }
    resetShareIntent();
  });

  useEffect(() => {
    if (hasShareIntent) handleShare();
  }, [hasShareIntent]);

  return null;
}
