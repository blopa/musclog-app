/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';

import { LandingSetupFailed } from '@/components/onboarding/LandingSetupFailed';

type MockButtonProps = { label: string; onPress?: () => void; testID?: string };

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (key: string) => key }),
}));
function mockRenderButton({ label, onPress, testID }: MockButtonProps) {
  return createElement(
    'button',
    { onClick: onPress, type: 'button', 'data-testid': testID },
    label
  );
}

jest.mock('platework/src/components/Button', () => ({
  Button: (props: MockButtonProps) => mockRenderButton(props),
}));

describe('LandingSetupFailed', () => {
  it('says setup did not finish and offers only a retry', () => {
    const onRetry = jest.fn();
    render(createElement(LandingSetupFailed, { onRetry }));

    expect(screen.getByText('onboarding.landing.setupFailed')).toBeTruthy();
    expect(screen.queryByText('onboarding.landing.skipSetup')).toBeNull();

    fireEvent.click(screen.getByTestId('onboarding-setup-retry'));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
