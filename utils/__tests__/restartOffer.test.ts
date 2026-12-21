import { pickRestartSlot, type RestartSlotInput } from '@/utils/restartOffer';

const combinations: (RestartSlotInput & { expected: ReturnType<typeof pickRestartSlot> })[] = [
  { comebackAllowed: false, comebackRunning: false, freshStartVisible: false, expected: null },
  { comebackAllowed: true, comebackRunning: false, freshStartVisible: false, expected: 'comeback' },
  { comebackAllowed: false, comebackRunning: true, freshStartVisible: false, expected: null },
  { comebackAllowed: true, comebackRunning: true, freshStartVisible: false, expected: 'comeback' },
  {
    comebackAllowed: false,
    comebackRunning: false,
    freshStartVisible: true,
    expected: 'freshStart',
  },
  {
    comebackAllowed: true,
    comebackRunning: false,
    freshStartVisible: true,
    expected: 'freshStart',
  },
  { comebackAllowed: false, comebackRunning: true, freshStartVisible: true, expected: null },
  { comebackAllowed: true, comebackRunning: true, freshStartVisible: true, expected: 'comeback' },
];

describe('pickRestartSlot', () => {
  it.each(combinations)(
    'allowed $comebackAllowed, running $comebackRunning, fresh start $freshStartVisible',
    ({ expected, ...input }) => {
      expect(pickRestartSlot(input)).toBe(expected);
    }
  );
});
