import { renderHook } from '@testing-library/react';

import { type NavCenterAction } from '@/constants/settings';
import { type TrackingFocus } from '@/constants/trackingFocus';
import { useNavCenterAction } from '@/hooks/useNavCenterAction';

let mockSettings: {
  navCenterAction: NavCenterAction;
  trackingFocus: TrackingFocus;
  isAiConfigured: boolean;
};
let mockHasCamera = true;
let mockSpeechReady = true;

jest.mock('@/components/CameraView', () => ({ useHasCamera: () => mockHasCamera }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));
jest.mock('@/hooks/useSpeechAvailability', () => ({
  useSpeechAvailability: () => ({ readiness: mockSpeechReady ? 'ready' : 'unavailable' }),
}));
jest.mock('@/utils/speechAvailability', () => ({
  isSpeechReady: (availability: { readiness: string }) => availability.readiness === 'ready',
}));

const resolved = () => renderHook(() => useNavCenterAction()).result.current;

describe('useNavCenterAction', () => {
  beforeEach(() => {
    mockSettings = { navCenterAction: 'auto', trackingFocus: 'both', isAiConfigured: true };
    mockHasCamera = true;
    mockSpeechReady = true;
  });

  it('keeps the stored choice apart from what it resolves to', () => {
    expect(resolved()).toMatchObject({ choice: 'auto', resolved: 'camera' });
  });

  it('lets automatic pick voice for a workout-only focus when voice commands are ready', () => {
    mockSettings.trackingFocus = 'workout';

    expect(resolved()).toMatchObject({ choice: 'auto', resolved: 'voice' });
  });

  it('keeps the camera for a workout-only focus when voice commands are not ready', () => {
    mockSettings.trackingFocus = 'workout';
    mockSettings.isAiConfigured = false;

    expect(resolved().resolved).toBe('camera');
  });

  it('resolves to nothing for a camera choice on a phone with no camera', () => {
    mockSettings.navCenterAction = 'camera';
    mockHasCamera = false;

    expect(resolved()).toMatchObject({ choice: 'camera', resolved: null, hasCamera: false });
  });

  it('honours an explicit voice choice and reports whether voice can record', () => {
    mockSettings.navCenterAction = 'voice';
    mockSpeechReady = false;

    expect(resolved()).toMatchObject({ resolved: 'voice', voiceReady: false });
  });
});
