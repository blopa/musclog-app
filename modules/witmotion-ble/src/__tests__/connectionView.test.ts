import { deriveConnectionView } from '../connectionView';
import type { WitMotionLink, WitMotionState } from '../types';

const EMPTY_LIVE_DATA = {
  accel: null,
  gyro: null,
  angle: null,
  magnetic: null,
  batteryVoltage: null,
  batteryPercent: null,
  updatedAt: null,
};

const state = (overrides: Partial<WitMotionState> = {}): WitMotionState => ({
  bleState: 'poweredOn',
  isScanning: false,
  discoveredDevices: [],
  liveData: EMPTY_LIVE_DATA,
  packetCount: 0,
  scanError: null,
  link: null,
  ...overrides,
});

const link = (overrides: Partial<WitMotionLink>): WitMotionLink => ({
  attemptId: 'a1',
  deviceId: 'dev-1',
  phase: null,
  end: null,
  ...overrides,
});

describe('deriveConnectionView', () => {
  it('is idle with nothing going on', () => {
    expect(deriveConnectionView(state())).toEqual({
      status: 'idle',
      isConnected: false,
      connectedDevice: null,
      error: null,
    });
  });

  it('reports scanning while a scan runs', () => {
    expect(deriveConnectionView(state({ isScanning: true })).status).toBe('scanning');
  });

  it('reports connecting for the connecting phase', () => {
    const view = deriveConnectionView(state({ link: link({ phase: 'connecting' }) }));

    expect(view.status).toBe('connecting');
    expect(view.isConnected).toBe(false);
  });

  it.each(['linkUp', 'notifying', 'streaming'] as const)('is connected at %s', (phase) => {
    const view = deriveConnectionView(state({ link: link({ phase }) }));

    expect(view.status).toBe('connected');
    expect(view.isConnected).toBe(true);
  });

  it('names the connected device from the discovered list, else by its id', () => {
    const connected = link({ phase: 'streaming' });
    const named = deriveConnectionView(
      state({ link: connected, discoveredDevices: [{ id: 'dev-1', name: 'WT901' }] })
    );
    expect(named.connectedDevice).toEqual({ id: 'dev-1', name: 'WT901' });
    expect(deriveConnectionView(state({ link: connected })).connectedDevice).toEqual({
      id: 'dev-1',
      name: 'dev-1',
    });
  });

  it('reports a scan error and a failed link end, but not one the person asked for', () => {
    expect(
      deriveConnectionView(state({ scanError: { code: 'scanFailed', detail: 'no adapter' } }))
    ).toMatchObject({ status: 'error', error: 'no adapter' });

    expect(
      deriveConnectionView(state({ link: link({ end: { reason: 'lost', code: 'linkLost' } }) }))
    ).toMatchObject({ status: 'error', error: 'linkLost' });

    expect(
      deriveConnectionView(
        state({ link: link({ end: { reason: 'requested', code: 'turnedOff' } }) })
      )
    ).toMatchObject({ status: 'idle', error: null });
  });
});
