import { act, renderHook } from '@testing-library/react';

import { UserService } from '@/database/services/UserService';
import { useSessionBleTracking } from '@/hooks/useSessionBleTracking';
import { sensorLink } from '@/services/devices/sensorLink';
import { workoutSensorSession } from '@/services/devices/workoutSensorSession';
import { compressRawToDataPoints, saveBleWorkoutFile } from '@/utils/bleWorkoutDataStorage';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';

const mockLink = {
  key: 'link-1' as string | null,
  batch: null as null | ((batch: any, linkKey: string | null) => void),
  ended: null as null | ((linkKey: string, reason: string) => void),
  state: { phase: 'ready', deviceId: 'sensor' } as any,
};
const mockShowSnackbar = jest.fn();
const mockDevices = {
  devices: [{ deviceId: 'sensor', displayName: 'Bar sensor' }] as any[],
  isLoading: false,
};

jest.mock('@/services/devices/workoutSensorSession', () => ({
  workoutSensorSession: {
    subscribe: () => () => undefined,
    isActive: () => false,
    markMounted: jest.fn(() => jest.fn()),
  },
}));

jest.mock('@/services/devices/sensorLink', () => ({
  sensorLink: {
    subscribe: () => () => undefined,
    getSnapshot: () => mockLink.state,
    acquire: jest.fn(),
    release: jest.fn(),
    currentLinkKey: () => mockLink.key,
    onBatch: jest.fn((listener) => {
      mockLink.batch = listener;
      return () => {
        mockLink.batch = null;
      };
    }),
    onLinkEnded: jest.fn((listener) => {
      mockLink.ended = listener;
      return () => {
        mockLink.ended = null;
      };
    }),
  },
}));
jest.mock('@/hooks/useSavedDevices', () => ({ useSavedDevices: () => mockDevices }));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatest: jest.fn(async () => null) },
}));
jest.mock('@/database/services/UserService', () => ({
  UserService: { getCurrentUser: jest.fn(async () => null) },
}));
jest.mock('@/utils/bleWorkoutDataStorage', () => ({
  createBleWorkoutTrackingTempFile: jest.fn(() => ({
    delete: jest.fn(),
    parentDirectory: { delete: jest.fn() },
  })),
  appendBleWorkoutSamplesToNdjsonFile: jest.fn(),
  saveBleWorkoutFile: jest.fn(async () => 'recording-uri'),
  compressRawToDataPoints: jest.fn(async () => {}),
}));

const current = () => ({
  set: { id: 'bench-set', reps: 8 },
  exercise: {
    name: 'Bench',
    muscleGroup: 'chest',
    equipmentType: 'barbell',
    mechanicType: 'compound',
  },
  setNumber: 1,
});

const samples = (linkKey: string | null = mockLink.key) =>
  mockLink.batch?.(
    {
      packets: Array.from({ length: 20 }, () => ({
        kind: 'motion',
        timestamp: 1,
        accel: {},
        gyro: {},
        angle: {},
      })),
    },
    linkKey
  );

const input = (overrides: Record<string, unknown> = {}) => ({
  workoutLogId: 'log',
  workoutLog: { id: 'log' } as any,
  currentSetData: current() as any,
  reps: 9,
  bleGenerateChartPayload: true,
  autoConnect: true,
  isSettingsLoading: false,
  ...overrides,
});

const renderSession = (overrides?: Record<string, unknown>) =>
  renderHook((props) => useSessionBleTracking(props), { initialProps: input(overrides) });

beforeEach(() => {
  jest.clearAllMocks();
  mockLink.key = 'link-1';
  mockDevices.devices = [{ deviceId: 'sensor', displayName: 'Bar sensor' }];
});

describe('connecting', () => {
  it('asks for the saved sensor while the workout is open and lets go when it closes', () => {
    const hook = renderSession();

    expect(workoutSensorSession.markMounted).toHaveBeenCalled();
    expect(sensorLink.acquire).toHaveBeenCalledWith('workout', 'sensor');

    hook.unmount();
    expect(sensorLink.release).toHaveBeenCalledWith('workout');
  });

  it.each([
    ['auto connect is off', { autoConnect: false }],
    ['settings are still loading', { isSettingsLoading: true }],
  ])('does not connect while %s', (_name, overrides) => {
    renderSession(overrides);

    expect(sensorLink.acquire).not.toHaveBeenCalled();
  });

  it('does not connect without a saved sensor', () => {
    mockDevices.devices = [];

    renderSession();

    expect(sensorLink.acquire).not.toHaveBeenCalled();
  });

  it('lets the sensor go as soon as the workout is finished', () => {
    const hook = renderSession();

    hook.rerender(input({ workoutLog: { id: 'log', completedAt: 1 } }));

    expect(sensorLink.release).toHaveBeenCalledWith('workout');
  });
});

describe('recording', () => {
  it('preserves recording identity, uses logged reps, and refuses to attach to another row', async () => {
    const hook = renderSession();
    act(() => {
      hook.result.current.startRecording();
      samples();
    });
    hook.rerender(
      input({
        currentSetData: {
          ...current(),
          exercise: { ...current().exercise, name: 'Replacement' },
        },
      })
    );
    await act(async () => {
      expect(await hook.result.current.finishSetRecording('bench-set', 12)).toEqual({
        setId: 'bench-set',
        uri: 'recording-uri',
        reps: 12,
      });
    });
    expect(saveBleWorkoutFile).toHaveBeenCalledWith(
      expect.objectContaining({
        exerciseName: 'Bench',
        reps: 12,
        workoutLogId: 'log',
        deviceDisplayName: 'Bar sensor',
      })
    );
    hook.result.current.attachRecordingToSet('squat-set', 100);
    expect(compressRawToDataPoints).not.toHaveBeenCalled();
    hook.result.current.attachRecordingToSet('bench-set', 12);
    expect(compressRawToDataPoints).toHaveBeenCalledWith('recording-uri', 'bench-set', 12);
  });

  it('sends the age only for a plausible birthday', async () => {
    const saveAge = async (dateOfBirth: number) => {
      (UserService.getCurrentUser as jest.Mock).mockResolvedValueOnce({ dateOfBirth });
      const hook = renderSession();
      act(() => {
        hook.result.current.startRecording();
        samples();
      });
      await act(async () => {
        await hook.result.current.finishSetRecording('bench-set', 12);
      });
      const [args] = (saveBleWorkoutFile as jest.Mock).mock.calls.at(-1);
      return args;
    };

    const plausible = await saveAge(Date.now() - 30 * 365 * MS_PER_SOLAR_DAY);
    expect(plausible.userAgeYears).toBeGreaterThan(0);

    const implausible = await saveAge(Date.now() - 2 * 365 * MS_PER_SOLAR_DAY);
    expect(implausible).not.toHaveProperty('userAgeYears');
  });

  it('completing another Inline row never changes the recorded movement or reps', async () => {
    const hook = renderSession();
    act(() => {
      hook.result.current.startRecording();
      samples();
    });
    await act(async () => {
      await hook.result.current.finishSetRecording('squat-set', 100);
    });
    hook.result.current.attachRecordingToSet('squat-set', 100);
    expect(saveBleWorkoutFile).toHaveBeenCalledWith(
      expect.objectContaining({ exerciseName: 'Bench', reps: 9 })
    );
    expect(compressRawToDataPoints).not.toHaveBeenCalled();
  });

  it('does not start before the sensor is ready', () => {
    mockLink.key = null;
    const hook = renderSession();

    act(() => hook.result.current.startRecording());

    expect(hook.result.current.isRecording).toBe(false);
  });

  it('does not render again for sensor batches', () => {
    let renders = 0;
    const hook = renderHook(() => {
      renders += 1;
      return useSessionBleTracking(input());
    });
    act(() => hook.result.current.startRecording());
    const before = renders;

    act(() => {
      samples();
      samples();
    });

    expect(renders).toBe(before);
  });

  it('drops samples from another link', async () => {
    const hook = renderSession();
    act(() => {
      hook.result.current.startRecording();
      samples('link-2');
    });

    await act(async () => {
      await hook.result.current.finishSetRecording();
    });

    expect(saveBleWorkoutFile).not.toHaveBeenCalled();
  });

  it('keeps a recording cut by a lost link, marked incomplete and without chart points', async () => {
    const hook = renderSession();
    act(() => {
      hook.result.current.startRecording();
      samples();
    });

    await act(async () => mockLink.ended?.('link-1', 'lost'));

    expect(saveBleWorkoutFile).toHaveBeenCalledWith(
      expect.objectContaining({ incomplete: true, sampleCount: 20 })
    );
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'error',
      'workoutSession.sensorLostWhileRecording',
      { duration: 0 }
    );
    expect(hook.result.current.isRecording).toBe(false);
    await act(async () => {
      expect(await hook.result.current.finishSetRecording('bench-set', 8)).toBeNull();
    });
    hook.result.current.attachRecordingToSet('bench-set', 8);
    expect(compressRawToDataPoints).not.toHaveBeenCalled();
  });

  it('shows no error when the person disconnects while recording', async () => {
    const hook = renderSession();
    act(() => {
      hook.result.current.startRecording();
      samples();
    });

    await act(async () => mockLink.ended?.('link-1', 'requested'));

    expect(saveBleWorkoutFile).toHaveBeenCalled();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it('discards an unfinished recording when the workout screen closes', () => {
    const hook = renderSession();
    act(() => {
      hook.result.current.startRecording();
      samples();
    });

    hook.unmount();

    expect(saveBleWorkoutFile).not.toHaveBeenCalled();
    expect(mockLink.batch).toBeNull();
  });
});
