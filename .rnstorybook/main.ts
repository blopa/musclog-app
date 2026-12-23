import type { StorybookConfig } from '@storybook/react-native';

const config: StorybookConfig = {
  stories: [
    './stories/**/*.stories.tsx',
    ...(process.env.STORYBOOK_INCLUDE_WEBSITE === 'true' ? ['./web-stories/**/*.stories.tsx'] : []),
  ],
  deviceAddons: ['@storybook/addon-ondevice-controls', '@storybook/addon-ondevice-actions'],
};

export default config;
