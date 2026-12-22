// Initialize Storybook's polyfills before loading the UI or any story.
import '@storybook/react-native/polyfills';
import '@/global.css';

import { registerRootComponent } from 'expo';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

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
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StorybookUI />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

registerRootComponent(StorybookRoot);

export default StorybookRoot;
