import { fn } from 'storybook/test';

// The catalogue is a synthetic profile; never navigate into onboarding.
export function useNeedsSetup() {
  return { needsSetup: false, finishSetup: fn() };
}
