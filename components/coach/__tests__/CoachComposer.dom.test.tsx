import { render, screen } from '@testing-library/react';
import type { SendProps } from 'react-native-gifted-chat';

import { CoachSendButton } from '@/components/coach/CoachComposer';
import type { ExtendedIMessage } from '@/hooks/useChatMessages';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-native-gifted-chat', () => ({ Composer: () => null }));

const mockedTheme = jest.mocked(useTheme);
const theme = THEMES['kinetic-retro'];

function renderSend({
  text = '',
  isSending,
  hasAttachedImage = false,
}: {
  text?: string;
  isSending: boolean;
  hasAttachedImage?: boolean;
}) {
  const onSend = jest.fn();
  const sendProps = { text, onSend } as unknown as SendProps<ExtendedIMessage>;
  const { container } = render(
    <CoachSendButton
      sendProps={sendProps}
      composerSeedText={null}
      hasAttachedImage={hasAttachedImage}
      isSending={isSending}
    />
  );

  return { onSend, markup: container.innerHTML };
}

describe('CoachComposer send button (plated)', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(theme);
  });

  it('is not drawn dashed while sending with an empty composer', () => {
    const { markup, onSend } = renderSend({ isSending: true });

    expect(screen.getByLabelText(/send/i)).toBeTruthy();

    expect(markup).not.toContain('dashed');
    expect(onSend).not.toHaveBeenCalled();
  });

  it('is drawn dashed when empty and not sending', () => {
    const { markup } = renderSend({ isSending: false });

    expect(markup).toContain('dashed');
  });
});
