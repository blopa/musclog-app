import type { Preview } from '@storybook/react-native';

import { StoryCanvas } from './StoryCanvas';

const preview: Preview = {
  decorators: [
    (Story, context) => (
      <StoryCanvas
        storyId={context.id}
        args={context.args}
        renderStory={(overrides) =>
          overrides ? <Story args={{ ...context.args, ...overrides }} /> : <Story />
        }
      />
    ),
  ],
  parameters: {
    controls: { matchers: { color: /(background|color)$/i } },
  },
};

export default preview;
