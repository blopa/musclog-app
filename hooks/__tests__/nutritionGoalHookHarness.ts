import { Subject } from 'rxjs';

export type FakeTable = { name: string; subject: Subject<unknown>; unsubscribe: jest.Mock };

export function createFakeDatabase() {
  const subscribed: FakeTable[] = [];

  const get = jest.fn((name: string) => ({
    query: jest.fn(() => {
      const observeSource = () => ({
        subscribe: (observer: { next?: (value: unknown) => void }) => {
          const subject = new Subject<unknown>();
          const unsubscribe = jest.fn();
          const subscription = subject.subscribe(observer);
          subscribed.push({ name, subject, unsubscribe });
          observer.next?.([]);

          return {
            unsubscribe: () => {
              unsubscribe();
              subscription.unsubscribe();
            },
          };
        },
      });

      return { observe: observeSource, observeWithColumns: observeSource };
    }),
  }));

  return {
    database: { get },
    subscribed,
    subscriptionsTo: (name: string) => subscribed.filter((entry) => entry.name === name),
  };
}

export function fakeGoal(id: string, isDynamic = false) {
  return { id, isDynamic } as never;
}
