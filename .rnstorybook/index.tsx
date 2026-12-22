// The generated file initializes Storybook's polyfills before the rest of the app.
import { view } from './storybook.requires';

import '../global.css';

import { registerRootComponent } from 'expo';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const StorybookUI = view.getStorybookUI({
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
