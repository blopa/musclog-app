import fs from 'fs';
import path from 'path';

jest.mock('buffer', () => jest.requireActual('buffer/'));

import { Buffer } from 'buffer';

import { createScaleAdapters } from '../../../services/scales/adapterRegistry';
import { waitForRawReading } from '../src/ble/shared';
import type { BleChar, BleDevice } from '../src/ble/session/ports';
import type { ScaleAdapter, UserProfile } from '../src/interfaces/scale-adapter';
import { normalizeUuid } from '../shims/bleTypes';
import type { ReplayOptions, SessionFixture, SessionResult } from '../shims/replayTypes';
import type { Trace } from '../tests/helpers/replay/trace';

const FIXTURES_DIR = path.join(__dirname, '..', 'tests', 'fixtures');
const GOLDEN_DIR = path.join(__dirname, '..', 'tests', 'golden', 'sessions');

const FAKE_ADDRESS = '02:00:00:00:00:01';
const DEFAULT_NOW = Date.UTC(2026, 0, 1);
const TAIL_MS = 60_000;

const FIXTURE_HELPERS = new Set(['qn/cs10g-501-parts.ts', 'qn/frames.ts', 'sig/frames.ts']);

const DEFAULT_PROFILE: UserProfile = { height: 183, age: 30, gender: 'male', isAthlete: false };

const short = (uuid: string): string =>
  /^0000([0-9a-f]{4})00001000800000805f9b34fb$/.exec(uuid)?.[1] ?? uuid;

type Fixture = SessionFixture & { family: string };

function loadFixtures(): Fixture[] {
  const fixtures: Fixture[] = [];
  const seen = new Set<string>();
  for (const family of fs.readdirSync(FIXTURES_DIR).sort()) {
    for (const file of fs.readdirSync(path.join(FIXTURES_DIR, family)).sort()) {
      const mod = require(path.join(FIXTURES_DIR, family, file)) as { session?: SessionFixture };
      if (!mod.session) {
        if (!FIXTURE_HELPERS.has(`${family}/${file}`)) {
          throw new Error(`${family}/${file} exports no session and is not a known helper`);
        }
        continue;
      }
      for (const name of Object.keys(mod.session.traces)) {
        if (seen.has(`${family}/${name}`)) {
          throw new Error(`trace ${family}/${name} is defined twice`);
        }
        seen.add(`${family}/${name}`);
      }
      fixtures.push({ ...mod.session, family });
    }
  }

  return fixtures;
}

function freshAdapter(fixture: SessionFixture): ScaleAdapter {
  const adapter = createScaleAdapters().find((candidate) => candidate.name === fixture.adapter);
  if (!adapter) {
    throw new Error(`no allowlisted adapter is named "${fixture.adapter}"`);
  }
  if (fixture.config) {
    adapter.configure?.(fixture.config);
  }

  return adapter;
}

async function replaySession(
  adapter: ScaleAdapter,
  trace: Trace,
  options: ReplayOptions
): Promise<SessionResult> {
  if (options.timeZone) {
    throw new Error(`a fixture asked for ${options.timeZone}; this harness replays in UTC only`);
  }
  const zoneOffset = jest.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(0);
  try {
    jest.useFakeTimers({
      now: options.now ?? DEFAULT_NOW,
      doNotFake: [
        'nextTick',
        'queueMicrotask',
        'performance',
        'hrtime',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'requestIdleCallback',
        'cancelIdleCallback',
      ],
    });
    const startedAt = Date.now();
    const at = (): number => Date.now() - startedAt;
    let seq = 0;
    const result: SessionResult = {
      settled: { by: 'never', atMs: 0 },
      reading: null,
      history: [],
      subscribes: [],
      writes: [],
      rxDropped: 0,
      payload: null,
    };
    const listeners = new Map<string, (data: Buffer) => void>();
    const declared = [
      ...(adapter.characteristics ?? []).map((characteristic) => characteristic.uuid),
      adapter.charNotifyUuid,
      adapter.charWriteUuid,
    ].filter((uuid): uuid is string => !!uuid);
    const charMap = new Map<string, BleChar>();
    for (const uuid of (options.chars ?? declared).map(normalizeUuid)) {
      charMap.set(uuid, {
        subscribe: async (callback) => {
          listeners.set(uuid, callback);
          await Promise.resolve();
          result.subscribes.push({ seq: seq++, atMs: at(), uuid: short(uuid) });

          return () => listeners.get(uuid) === callback && listeners.delete(uuid);
        },
        write: async (data, withResponse) => {
          result.writes.push({
            seq: seq++,
            atMs: at(),
            uuid: short(uuid),
            hex: Buffer.from(data).toString('hex'),
            withResponse,
          });
        },
        read: async () => Buffer.alloc(0),
      });
    }
    let onDisconnect = (): void => {};
    const device: BleDevice = {
      onDisconnect: (callback) => (onDisconnect = callback),
      fireDisconnect: () => onDisconnect(),
    };
    let dropped = false;
    let done = false;
    const profile = options.profile ?? DEFAULT_PROFILE;
    waitForRawReading({
      charMap,
      device,
      adapter,
      profile,
      address: trace.advert?.address ?? FAKE_ADDRESS,
      scaleAuth: options.scaleAuth,
      deviceName: trace.advert?.localName || undefined,
      manufacturerData: trace.advert?.manufacturerData,
    }).then(
      (raw) => {
        done = true;
        result.settled = { by: dropped ? 'disconnect' : 'reading', atMs: at() };
        result.reading = raw.reading;
        result.history = raw.history ?? [];
        result.payload = adapter.computeMetrics(raw.reading, profile);
      },
      (error: unknown) => {
        done = true;
        result.settled = {
          by: 'error',
          atMs: at(),
          error: error instanceof Error ? error.message : String(error),
        };
      }
    );
    await jest.advanceTimersByTimeAsync(0);

    const notifyUuid = normalizeUuid(
      adapter.characteristics?.find((characteristic) => characteristic.type === 'notify')?.uuid ??
        adapter.charNotifyUuid!
    );
    const end = trace.disconnectAtMs ?? Infinity;
    for (const step of trace.steps) {
      if (done || step.dir !== 'rx' || step.atMs > end) {
        continue;
      }
      await jest.advanceTimersByTimeAsync(Math.max(0, step.atMs - at()));
      const listener = listeners.get(step.uuid ? normalizeUuid(step.uuid) : notifyUuid);
      if (listener) {
        listener(Buffer.from(step.hex, 'hex'));
      } else {
        result.rxDropped += 1;
      }
      await jest.advanceTimersByTimeAsync(0);
    }
    if (!done) {
      const last = trace.steps.at(-1)?.atMs ?? 0;
      await jest.advanceTimersByTimeAsync(Math.max(0, Math.min(end, last + TAIL_MS) - at()));
    }
    if (!done) {
      dropped = true;
      device.fireDisconnect();
      await jest.advanceTimersByTimeAsync(0);
    }

    return result;
  } finally {
    jest.useRealTimers();
    zoneOffset.mockRestore();
  }
}

const fixtures = loadFixtures();

const cases = fixtures.flatMap((fixture) =>
  Object.entries(fixture.traces).map(([name, trace]) => ({ fixture, name, trace }))
);

describe('vendored adapters replay the upstream golden sessions', () => {
  it.each(cases.map((item) => [`${item.fixture.family}/${item.name}`, item] as const))(
    '%s',
    async (_label, { fixture, name, trace }) => {
      const result = await replaySession(freshAdapter(fixture), trace, fixture);
      const golden = fs.readFileSync(
        path.join(GOLDEN_DIR, fixture.family, `${name}.json`),
        'utf8'
      );

      expect(`${JSON.stringify(result, null, 2)}\n`).toBe(golden);
    }
  );

  it('has a golden for every trace and a trace for every golden', () => {
    const traceFiles = new Set(cases.map((item) => `${item.fixture.family}/${item.name}.json`));
    const goldenFiles = new Set(
      fs
        .readdirSync(GOLDEN_DIR)
        .flatMap((family) =>
          fs.readdirSync(path.join(GOLDEN_DIR, family)).map((file) => `${family}/${file}`)
        )
    );

    expect([...goldenFiles].sort()).toEqual([...traceFiles].sort());
  });

  it('replays captured traces from real scales, not only derived ones', () => {
    const provenance = (value: string) =>
      cases.filter((item) => item.trace.provenance === value).length;

    expect(provenance('captured')).toBeGreaterThanOrEqual(14);
    expect(provenance('derived')).toBeGreaterThan(0);
  });

  it('reads a weight out of every captured trace that settles on a reading', async () => {
    const captured = cases.filter((item) => item.trace.provenance === 'captured');
    let withWeight = 0;
    for (const { fixture, trace } of captured) {
      const result = await replaySession(freshAdapter(fixture), trace, fixture);
      if (result.settled.by === 'reading' && result.reading) {
        expect(result.reading.weight).toBeGreaterThan(20);
        expect(result.reading.weight).toBeLessThan(300);
        withWeight += 1;
      }
    }

    expect(withWeight).toBeGreaterThan(10);
  });
});
