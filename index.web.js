import '@expo/metro-runtime';

import { loadBootLanguages } from './lang/bootLanguages';

// The app must not start before its languages are here: hydration has to match the exported page.
loadBootLanguages().then(
  () => require('expo-router/entry'),
  (error) => console.error('[boot] Failed to load the language:', error)
);
