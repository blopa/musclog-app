import type { DeviceErrorCode } from '@/utils/devices/deviceErrors';
import type { SetupDevice, SetupState } from '@/utils/devices/setupFlow';
import { INITIAL_SETUP_STATE, setupReducer, showOtherAppHint } from '@/utils/devices/setupFlow';

const DEVICE: SetupDevice = { id: 'd1', advertisedName: 'WT901BLE' };

const withView = (view: SetupState['view'], extra: Partial<SetupState> = {}): SetupState => ({
  view,
  round: 0,
  failures: 0,
  ...extra,
});

describe('setupReducer readiness', () => {
  it('ignores an automatic readiness event outside the waiting steps', () => {
    const prepare = INITIAL_SETUP_STATE;
    expect(
      setupReducer(prepare, { type: 'readiness', readiness: 'bluetoothOff', fromAction: false })
    ).toBe(prepare);
  });

  it.each([
    ['needsAccess', { step: 'access', blocked: false }],
    ['accessBlocked', { step: 'access', blocked: true }],
    ['bluetoothOff', { step: 'bluetoothOff' }],
    ['unsupported', { step: 'unsupported' }],
  ] as const)('moves from prepare to the view for %s on a user action', (readiness, view) => {
    expect(
      setupReducer(INITIAL_SETUP_STATE, { type: 'readiness', readiness, fromAction: true }).view
    ).toEqual(view);
  });

  it('starts searching and counts a round when ready on a user action', () => {
    const next = setupReducer(INITIAL_SETUP_STATE, {
      type: 'readiness',
      readiness: 'ready',
      fromAction: true,
    });
    expect(next.view).toEqual({ step: 'searching', ended: false, error: null });
    expect(next.round).toBe(1);
  });

  it.each(['access', 'bluetoothOff'] as const)(
    'starts searching from %s when readiness becomes ready without an action',
    (step) => {
      const view = step === 'access' ? { step, blocked: true } : { step };
      const next = setupReducer(withView(view), {
        type: 'readiness',
        readiness: 'ready',
        fromAction: false,
      });
      expect(next.view.step).toBe('searching');
      expect(next.round).toBe(1);
    }
  );

  it('does not restart a search that is already running on ready', () => {
    const searching = withView({ step: 'searching', ended: false, error: null }, { round: 2 });
    expect(
      setupReducer(searching, { type: 'readiness', readiness: 'ready', fromAction: true })
    ).toBe(searching);
  });

  it('moves a searching step to access when readiness is lost', () => {
    const searching = withView({ step: 'searching', ended: false, error: null });
    expect(
      setupReducer(searching, { type: 'readiness', readiness: 'bluetoothOff', fromAction: false })
        .view
    ).toEqual({ step: 'bluetoothOff' });
  });
});

describe('setupReducer search', () => {
  it('ends a running search', () => {
    const searching = withView({ step: 'searching', ended: false, error: null });
    expect(setupReducer(searching, { type: 'searchEnded' }).view).toEqual({
      step: 'searching',
      ended: true,
      error: null,
    });
  });

  it('ignores searchEnded when not searching', () => {
    expect(setupReducer(INITIAL_SETUP_STATE, { type: 'searchEnded' })).toBe(INITIAL_SETUP_STATE);
  });

  it('starts a new round on searchAgain once the search has ended', () => {
    const ended = withView({ step: 'searching', ended: true, error: 'scanFailed' }, { round: 1 });
    const next = setupReducer(ended, { type: 'searchAgain' });
    expect(next.round).toBe(2);
    expect(next.view).toEqual({ step: 'searching', ended: false, error: null });
  });

  it('keeps a running search on searchAgain', () => {
    const running = withView({ step: 'searching', ended: false, error: null }, { round: 1 });
    expect(setupReducer(running, { type: 'searchAgain' })).toBe(running);
  });
});

describe('setupReducer scanError', () => {
  const searching = withView({ step: 'searching', ended: false, error: null });

  it('moves to bluetoothOff on a bluetoothOff scan error', () => {
    expect(setupReducer(searching, { type: 'scanError', code: 'bluetoothOff' }).view).toEqual({
      step: 'bluetoothOff',
    });
  });

  it('moves to access on an accessDenied scan error', () => {
    expect(setupReducer(searching, { type: 'scanError', code: 'accessDenied' }).view).toEqual({
      step: 'access',
      blocked: false,
    });
  });

  it('keeps searching with the error for any other code', () => {
    expect(setupReducer(searching, { type: 'scanError', code: 'scanThrottled' }).view).toEqual({
      step: 'searching',
      ended: true,
      error: 'scanThrottled',
    });
  });

  it('ignores a scan error outside searching', () => {
    expect(setupReducer(INITIAL_SETUP_STATE, { type: 'scanError', code: 'scanFailed' })).toBe(
      INITIAL_SETUP_STATE
    );
  });
});

describe('setupReducer pick and link', () => {
  const searching = withView({ step: 'searching', ended: true, error: null });

  it('moves to connecting when a device is picked while searching', () => {
    expect(setupReducer(searching, { type: 'pick', device: DEVICE }).view).toEqual({
      step: 'connecting',
      device: DEVICE,
    });
  });

  it('ignores a pick outside searching', () => {
    expect(setupReducer(INITIAL_SETUP_STATE, { type: 'pick', device: DEVICE })).toBe(
      INITIAL_SETUP_STATE
    );
  });

  it('moves to tilt when the link is ready', () => {
    const connecting = withView({ step: 'connecting', device: DEVICE });
    expect(setupReducer(connecting, { type: 'link', status: 'ready', failure: null }).view).toEqual(
      {
        step: 'tilt',
        device: DEVICE,
      }
    );
  });

  it('fails with failures incremented on couldNotConnect for a retry-category code', () => {
    const connecting = withView({ step: 'connecting', device: DEVICE });
    const next = setupReducer(connecting, {
      type: 'link',
      status: 'couldNotConnect',
      failure: 'connectTimeout',
    });
    expect(next.view).toEqual({ step: 'failed', device: DEVICE, code: 'connectTimeout' });
    expect(next.failures).toBe(1);
  });

  it('uses connectFailed when a failed link has no code', () => {
    const connecting = withView({ step: 'connecting', device: DEVICE });
    const next = setupReducer(connecting, {
      type: 'link',
      status: 'couldNotConnect',
      failure: null,
    });
    expect(next.view).toEqual({ step: 'failed', device: DEVICE, code: 'connectFailed' });
  });

  it('does not count a fix-yourself failure as a retry failure', () => {
    const connecting = withView({ step: 'connecting', device: DEVICE });
    const next = setupReducer(connecting, {
      type: 'link',
      status: 'couldNotConnect',
      failure: 'accessBlocked',
    });
    expect(next.failures).toBe(0);
  });

  it('shows the other-app hint after two retry failures', () => {
    let state = withView({ step: 'connecting', device: DEVICE });
    const codes: DeviceErrorCode[] = ['connectFailed', 'connectFailed'];
    for (const code of codes) {
      state = setupReducer(state, { type: 'link', status: 'couldNotConnect', failure: code });
      state = setupReducer(state, { type: 'retry' });
    }
    expect(state.failures).toBe(2);
    expect(showOtherAppHint(state)).toBe(true);
  });

  it('does not show the other-app hint after one failure', () => {
    const next = setupReducer(withView({ step: 'connecting', device: DEVICE }), {
      type: 'link',
      status: 'couldNotConnect',
      failure: 'connectFailed',
    });
    expect(showOtherAppHint(next)).toBe(false);
  });

  it('ignores link status outside connecting and tilt', () => {
    expect(setupReducer(searching, { type: 'link', status: 'ready', failure: null })).toBe(
      searching
    );
  });

  it('moves to bluetoothOff and access from a link status', () => {
    const connecting = withView({ step: 'connecting', device: DEVICE });
    expect(
      setupReducer(connecting, { type: 'link', status: 'bluetoothOff', failure: null }).view
    ).toEqual({
      step: 'bluetoothOff',
    });
    expect(
      setupReducer(connecting, { type: 'link', status: 'needsAccess', failure: null }).view
    ).toEqual({
      step: 'access',
      blocked: false,
    });
  });
});

describe('setupReducer retry, reject and confirm', () => {
  it('retries a failed link back to connecting with the same device', () => {
    const failed = withView(
      { step: 'failed', device: DEVICE, code: 'connectFailed' },
      { failures: 1 }
    );
    expect(setupReducer(failed, { type: 'retry' }).view).toEqual({
      step: 'connecting',
      device: DEVICE,
    });
  });

  it('ignores retry outside failed', () => {
    expect(setupReducer(INITIAL_SETUP_STATE, { type: 'retry' })).toBe(INITIAL_SETUP_STATE);
  });

  it('returns to searching on reject from tilt or failed and counts a round', () => {
    const tilt = withView({ step: 'tilt', device: DEVICE });
    const next = setupReducer(tilt, { type: 'reject' });
    expect(next.view.step).toBe('searching');
    expect(next.round).toBe(1);
    const failed = withView({ step: 'failed', device: DEVICE, code: 'connectFailed' });
    expect(setupReducer(failed, { type: 'reject' }).view.step).toBe('searching');
  });

  it('ignores reject outside tilt and failed', () => {
    expect(setupReducer(INITIAL_SETUP_STATE, { type: 'reject' })).toBe(INITIAL_SETUP_STATE);
  });

  it('confirms the tilt check into done', () => {
    const tilt = withView({ step: 'tilt', device: DEVICE });
    expect(setupReducer(tilt, { type: 'confirm' }).view).toEqual({ step: 'done', device: DEVICE });
  });

  it('ignores confirm outside tilt', () => {
    expect(setupReducer(INITIAL_SETUP_STATE, { type: 'confirm' })).toBe(INITIAL_SETUP_STATE);
  });
});
