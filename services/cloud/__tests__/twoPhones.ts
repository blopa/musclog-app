import type { Database } from '@nozbe/watermelondb';

import type { SyncRequest, SyncResponse } from '@/utils/cloud/apiContract';

import type { AppliedRow } from '../inbox';
import type { SyncPosition } from '../syncRun';
import { type SqliteD1, sqliteD1 } from './sqliteD1';

jest.mock('cloudflare:test', () => ({ env: {} }), { virtual: true });
jest.mock('@/database/adapter', () => {
  const Loki = jest.requireActual('@nozbe/watermelondb/adapters/lokijs').default;
  return {
    __esModule: true,
    default: new Loki({
      schema: jest.requireActual('@/database/schema').schema,
      migrations: jest.requireActual('@/database/migrations').migrations,
      useWebWorker: false,
      useIncrementalIndexedDB: false,
      extraLokiOptions: { autosave: false },
      _testLokiAdapter: new (require('lokijs').LokiMemoryAdapter)(),
    }),
  };
});
jest.mock('@/utils/sentry', () => ({
  reportMessage: jest.fn(),
  captureException: jest.fn(),
  captureMessage: jest.fn(async () => {}),
}));
jest.mock('@/utils/flushLoadingPaint', () => ({ yieldToUi: async () => {} }));

interface LinkedPhone {
  send: (body: SyncRequest) => Promise<Response>;
}

interface Cloud {
  env: { SYNC_EPOCH: string };
  iron: { subscribe: (lineage: string) => void };
  logs: unknown[];
  linkPhone: (person: string, options?: { label?: string }) => Promise<LinkedPhone>;
}

export interface CloudServer {
  cloud: Cloud;
  db: SqliteD1;
}

export function startCloud(): CloudServer {
  const { Cloud: FakeCloud } = jest.requireActual('../../cloud-worker/test/fakes/app');
  const db = sqliteD1();
  const cloud = new FakeCloud({
    DB: db,
    WORKER_ENV: 'test',
    PUBLIC_ORIGIN: 'https://cloud.test',
    MAX_ACCOUNTS: '10',
    MAX_ROWS_PER_DAY: '100000',
    SYNC_EPOCH: '1',
    DOCUMENT_KEY_SECRET: 'a'.repeat(64),
    IDENTITY_HMAC_KEY: 'b'.repeat(64),
  });
  cloud.advance(Date.now() - cloud.now());

  return { cloud, db };
}

type Modules = {
  database: Database;
  schema: typeof import('@/database/schema').schema;
  portable: typeof import('@/database/portableRows');
  quiet: typeof import('@/database/quietWrites');
  sync: typeof import('../syncRun');
  users: typeof import('@/database/services/UserService');
  nutrition: typeof import('@/database/services/NutritionService');
};

export class Phone {
  position: SyncPosition = { since: 0, hasJoined: false, isRereading: false, epoch: null };
  readonly requests: SyncRequest[] = [];
  readonly responses: SyncResponse[] = [];
  applied: AppliedRow[] = [];
  private link: LinkedPhone | null = null;
  private losesAnswer = false;

  constructor(readonly modules: Modules) {}

  async join({ cloud }: CloudServer, person = 'ana', label = 'Phone'): Promise<void> {
    this.link = await cloud.linkPhone(person, { label });
  }

  async sync(): Promise<void> {
    this.applied = [];
    await this.modules.sync.runSync({
      position: this.position,
      timeZone: 'Europe/Amsterdam',
      send: (request) => this.send(request),
      save: async (position) => {
        this.position = position;
      },
      onApplied: (rows) => this.applied.push(...rows),
      shouldStop: () => false,
    });
  }

  private async send(request: SyncRequest): Promise<SyncResponse> {
    this.requests.push(request);

    if (this.requests.length > 500) {
      throw new Error('This phone never stops syncing');
    }

    const response = await (this.link as LinkedPhone).send(request);

    if (!response.ok) {
      throw new Error(`${response.status} ${await response.text()}`);
    }

    if (this.losesAnswer) {
      this.losesAnswer = false;
      throw new Error('The answer was lost');
    }

    const answer = (await response.json()) as SyncResponse;
    this.responses.push(answer);
    return answer;
  }

  loseNextAnswer(): void {
    this.losesAnswer = true;
  }

  async insert(table: string, values: Record<string, unknown>): Promise<string> {
    const { database, portable } = this.modules;
    const now = Date.now();
    const sealed = await portable.sealRow(table, {
      id: values.id ?? `${table}-${Math.random().toString(36).slice(2)}`,
      created_at: now,
      updated_at: now,
      ...values,
    });
    await database.write(() =>
      database.batch(
        database
          .get(table)
          .prepareCreateFromDirtyRaw({ ...sealed, _status: 'created', _changed: '' })
      )
    );

    return String(sealed.id);
  }

  async change(table: string, id: string, values: Record<string, unknown>): Promise<void> {
    const { database, portable, schema } = this.modules;
    const { sanitizedRaw } = jest.requireActual('@nozbe/watermelondb/RawRecord');
    const [current] = await this.rows(table, id);
    const sealed = await portable.sealRow(table, {
      ...current,
      updated_at: Date.now(),
      ...values,
    });
    const record = await database.get(table).find(id);
    await database.write(() =>
      database.batch(
        record.prepareUpdate(() => {
          record._raw = sanitizedRaw({ ...sealed, _status: 'updated' }, schema.tables[table]);
        })
      )
    );
  }

  async rows(table: string, id?: string): Promise<Record<string, unknown>[]> {
    const { quiet, portable } = this.modules;
    const rows = (await quiet.readRows(table)).map(({ $loki, _status, _changed, ...row }) => row);
    return Promise.all(
      rows
        .filter((row) => id === undefined || row.id === id)
        .map((row) => portable.openRow(table, row))
    );
  }

  async live(table: string): Promise<Record<string, unknown>[]> {
    return (await this.rows(table)).filter(({ deleted_at }) => deleted_at == null);
  }

  close(): void {
    const adapter = this.modules.database.adapter.underlyingAdapter as unknown as {
      _dispatcher: { _worker: { _bridge: { driver: { loki: { close: () => void } } } } };
    };
    adapter._dispatcher._worker._bridge.driver.loki.close();
  }
}

export async function newPhone(): Promise<Phone> {
  let modules: Modules | undefined;
  await jest.isolateModulesAsync(async () => {
    modules = {
      database: require('@/database/database-instance').database,
      schema: require('@/database/schema').schema,
      portable: require('@/database/portableRows'),
      quiet: require('@/database/quietWrites'),
      sync: require('../syncRun'),
      users: require('@/database/services/UserService'),
      nutrition: require('@/database/services/NutritionService'),
    };
  });

  return new Phone(modules as Modules);
}
