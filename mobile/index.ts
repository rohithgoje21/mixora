import 'expo-router/entry';
import { AppRegistry } from 'react-native';

import { ProcessTextSheet } from './src/processText/ProcessTextSheet';
import { initCrashReporting } from './src/utils/crashReporting';

// Here rather than in app/_layout.tsx: when Android starts the app straight
// into the text-selection sheet, the Expo Router tree never loads.
initCrashReporting();

// Second root, rendered by ProcessTextActivity for "Translate with Mixora".
// The name must match COMPONENT_NAME in modules/process-text-action/app.plugin.js.
AppRegistry.registerComponent('MixoraProcessText', () => ProcessTextSheet);
