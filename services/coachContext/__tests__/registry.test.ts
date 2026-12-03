import { COACH_RETRIEVERS } from '@/services/coachContext/registry';
import { COACH_DATA_LABELS } from '@/utils/coachContext/labels';

jest.mock('@/database/database-instance', () => ({ database: { get: jest.fn() } }));

describe('COACH_RETRIEVERS', () => {
  it('has a retriever for every data label and none else', () => {
    expect(Object.keys(COACH_RETRIEVERS).sort()).toEqual([...COACH_DATA_LABELS].sort());
    for (const retrieve of Object.values(COACH_RETRIEVERS)) {
      expect(typeof retrieve).toBe('function');
    }
  });
});
