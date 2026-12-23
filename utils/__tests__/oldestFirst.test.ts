import { oldestFirst } from '@/utils/oldestFirst';

describe('oldestFirst', () => {
  it('orders a newest-first list by time, keeping same-day entries in the order they were made', () => {
    const newestFirst = [
      { id: 'today-second', date: 2 },
      { id: 'today-first', date: 2 },
      { id: 'yesterday', date: 1 },
    ];

    expect(oldestFirst(newestFirst, (item) => item.date).map((item) => item.id)).toEqual([
      'yesterday',
      'today-first',
      'today-second',
    ]);
    expect(newestFirst[0].id).toBe('today-second');
  });
});
