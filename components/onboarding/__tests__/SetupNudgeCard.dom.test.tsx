/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';

import { SetupNudgeCard } from '@/components/onboarding/SetupNudgeCard';

type MockButtonProps = { label: string; onPress?: () => void; testID?: string };

function mockRenderButton({ label, onPress, testID }: MockButtonProps) {
  return createElement(
    'button',
    { onClick: onPress, type: 'button', 'data-testid': testID },
    label
  );
}

function mockRenderSkinBox({ children, testID }: { children: unknown; testID?: string }) {
  return createElement('div', { 'data-testid': testID }, children as never);
}

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: (props: { children: unknown; testID?: string }) => mockRenderSkinBox(props),
}));
jest.mock('platework/src/components/Button', () => ({
  Button: (props: MockButtonProps) => mockRenderButton(props),
}));
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: (props: MockButtonProps) => mockRenderButton(props),
}));

function renderCard(trigger: 'food' | 'workout', onFinish: () => void, onDismiss: () => void) {
  return render(createElement(SetupNudgeCard, { trigger, onFinish, onDismiss }));
}

describe('SetupNudgeCard', () => {
  it('shows the food copy for the food trigger', () => {
    renderCard('food', jest.fn(), jest.fn());

    expect(screen.getByText('onboarding.setupNudge.food.title')).toBeTruthy();
    expect(screen.getByText('onboarding.setupNudge.food.message')).toBeTruthy();
  });

  it('shows the workout copy for the workout trigger', () => {
    renderCard('workout', jest.fn(), jest.fn());

    expect(screen.getByText('onboarding.setupNudge.workout.title')).toBeTruthy();
    expect(screen.getByText('onboarding.setupNudge.workout.message')).toBeTruthy();
  });

  it('calls onFinish from the finish button', () => {
    const onFinish = jest.fn();
    const onDismiss = jest.fn();
    renderCard('food', onFinish, onDismiss);

    fireEvent.click(screen.getByText('common.finishSetup'));

    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('calls onDismiss from the not-now button', () => {
    const onFinish = jest.fn();
    const onDismiss = jest.fn();
    renderCard('workout', onFinish, onDismiss);

    fireEvent.click(screen.getByText('onboarding.setupNudge.notNow'));

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onFinish).not.toHaveBeenCalled();
  });
});
