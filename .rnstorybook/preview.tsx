import type { Preview } from '@storybook/react-native';

import { StoryCanvas } from './StoryCanvas';

const preview: Preview = {
  decorators: [
    (Story) => (
      <StoryCanvas>
        <Story />
      </StoryCanvas>
    ),
  ],
  parameters: {
    controls: { matchers: { color: /(background|color)$/i } },
  },
};

export default preview;
