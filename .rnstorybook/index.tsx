// Initialize Storybook's polyfills before loading the UI or any story.
import '@storybook/react-native/polyfills';
import '@/global.css';
import './fixtures/previewSafety';

import { registerRootComponent } from 'expo';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { seedPreview } from './fixtures/seedPreview';
import { view } from './storybook.requires';
import { isStoryFrame } from './storyFrame';

const StorybookUI = view.getStorybookUI({
  onDeviceUI: !isStoryFrame(),
  initialSelection: 'theme-button--primary',
  shouldPersistSelection: false,
  // Don't share the production app's persistent settings or database.
  storage: {
    getItem: async () => null,
    setItem: async () => {},
  },
});

function StorybookRoot() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    let mounted = true;
    void seedPreview().then(
      () => {
        if (mounted) {
          setStatus('ready');
        }
      },
      (error) => {
        console.error('[Storybook] Synthetic fixture initialization failed', error);
        if (mounted) {
          setStatus('error');
        }
      }
    );
    return () => {
      mounted = false;
    };
  }, []);
  if (status !== 'ready') {
    return (
      <View style={{ padding: 24 }}>
        <Text>
          {status === 'loading'
            ? 'Loading Storybook fixture data…'
            : 'Unable to initialize the synthetic preview data.'}
        </Text>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider preload={false}>
          <StorybookUI />
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

registerRootComponent(StorybookRoot);

export default StorybookRoot;
