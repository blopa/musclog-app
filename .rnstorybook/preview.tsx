import type { Preview } from '@storybook/react-native';

import { COLOR_ARG_MATCHER, PREVIEW_ARG_TYPES, PREVIEW_ARGS } from './previewControls';
import { StoryCanvas } from './StoryCanvas';
import { withoutPreviewArgs } from './storyFrame';

const preview: Preview = {
  args: PREVIEW_ARGS,
  argTypes: PREVIEW_ARG_TYPES,
  decorators: [
    (Story, context) => (
      <StoryCanvas
        storyId={context.id}
        args={context.args}
        renderStory={(overrides) => (
          <Story args={{ ...withoutPreviewArgs(context.args), ...overrides }} />
        )}
      />
    ),
  ],
  parameters: {
    controls: { matchers: { color: COLOR_ARG_MATCHER } },
  },
};

export default preview;
