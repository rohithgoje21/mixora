import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';

const dsn = process.env.EXPO_PUBLIC_GLITCHTIP_DSN;

/**
 * Crash reporting to GlitchTip (Sentry-SDK compatible). A no-op when no DSN
 * is configured, so local development needs no account. Never sends the
 * user's typed text or translations -- only the error itself.
 */
export function initCrashReporting() {
  if (!dsn) return;

  Sentry.init({
    dsn,
    release: Constants.expoConfig?.version,
    enableAutoSessionTracking: false,
    // Console breadcrumbs could capture logged user input; drop them.
    beforeBreadcrumb: (breadcrumb) => (breadcrumb.category === 'console' ? null : breadcrumb),
    beforeSend: (event) => {
      if (event.request) delete event.request.data;
      delete event.extra;
      return event;
    },
  });
}

export function sendTestError() {
  Sentry.captureException(new Error('Mixora test error (sent from Settings)'));
}
