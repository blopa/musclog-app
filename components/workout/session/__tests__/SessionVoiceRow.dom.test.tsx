/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';

import { SessionVoiceRow } from '@/components/workout/session/SessionVoiceRow';
import type { Handedness } from '@/database/models/User';

const rowDirection = (handedness?: Handedness) => {
  const { unmount } = render(<SessionVoiceRow handedness={handedness} voice={null} />);
  const direction = screen.getByTestId('session-voice-row').style.flexDirection;
  unmount();

  return direction;
};

describe('SessionVoiceRow', () => {
  it('mirrors the row only for a left-handed person', () => {
    expect(rowDirection('left')).toBe('row-reverse');
    expect(rowDirection('right')).toBe('row');
    expect(rowDirection('both')).toBe('row');
    expect(rowDirection()).toBe('row');
  });
});
