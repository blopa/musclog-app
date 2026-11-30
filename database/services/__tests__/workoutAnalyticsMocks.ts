jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: any) => ({ field, condition })),
    eq: jest.fn((value: any) => ({ op: 'eq', value })),
    notEq: jest.fn((value: any) => ({ op: 'notEq', value })),
    gte: jest.fn((value: any) => ({ op: 'gte', value })),
    lte: jest.fn((value: any) => ({ op: 'lte', value })),
    lt: jest.fn((value: any) => ({ op: 'lt', value })),
    oneOf: jest.fn((values: any[]) => ({ op: 'oneOf', values })),
    sortBy: jest.fn((field: string, direction: any) => ({ sortByField: field, direction })),
    take: jest.fn((count: number) => ({ takeCount: count })),
    asc: 'asc' as const,
    desc: 'desc' as const,
  },
}));

jest.mock('../../index', () => require('../../database-instance'));

jest.mock('../../database-instance', () => ({
  database: {
    get: jest.fn(),
    write: jest.fn((callback) => Promise.resolve(callback({} as any))),
    batch: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('../UserMetricService', () => ({
  UserMetricService: {
    getUserBodyWeightKgForVolume: jest.fn().mockResolvedValue(0),
  },
}));

export {};
