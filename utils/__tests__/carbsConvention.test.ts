import {
  FOOD_SOURCE_CARBS_CONVENTION,
  digestibleCarbs,
  manualEntryCarbsConvention,
  totalCarbsForFoodSource,
  totalCarbsFromSource,
} from '@/utils/carbsConvention';

describe('carbsConvention', () => {
  describe('totalCarbsFromSource', () => {
    it("leaves a 'total' source (USDA) unchanged", () => {
      expect(totalCarbsFromSource('total', { carbs: 30, fiber: 5 })).toBe(30);
    });

    it("adds fiber for a 'net' source (EU label)", () => {
      expect(totalCarbsFromSource('net', { carbs: 25, fiber: 5 })).toBe(30);
    });

    it('off-mixed without an explicit total assumes net (EU-dominant) and adds fiber', () => {
      expect(totalCarbsFromSource('off-mixed', { carbs: 25, fiber: 5 })).toBe(30);
    });

    it('off-mixed prefers carbohydrates-total when present and self-consistent', () => {
      expect(totalCarbsFromSource('off-mixed', { carbs: 28, fiber: 3, offCarbsTotal: 31 })).toBe(
        31
      );
    });

    it('off-mixed ignores an inconsistent carbohydrates-total smaller than carbs', () => {
      expect(totalCarbsFromSource('off-mixed', { carbs: 30, fiber: 4, offCarbsTotal: 10 })).toBe(
        34
      );
    });

    describe('off-mixed energy reconciliation', () => {
      const coMacros = { protein: 3, fat: 2 };

      it('keeps carbs as total when the stated energy matches the total interpretation', () => {
        expect(
          totalCarbsFromSource('off-mixed', {
            carbs: 20,
            fiber: 5,
            energyReconciliation: { statedKcalPer100g: 100, ...coMacros },
          })
        ).toBe(20);
      });

      it('adds fiber when the stated energy matches the net interpretation', () => {
        expect(
          totalCarbsFromSource('off-mixed', {
            carbs: 15,
            fiber: 5,
            energyReconciliation: { statedKcalPer100g: 100, ...coMacros },
          })
        ).toBe(20);
      });

      it('falls back to the net default when the energy is inconclusive', () => {
        expect(
          totalCarbsFromSource('off-mixed', {
            carbs: 15,
            fiber: 5,
            energyReconciliation: { statedKcalPer100g: 90, ...coMacros },
          })
        ).toBe(20);
      });

      it('ignores the energy hint when there is no fiber (interpretations are identical)', () => {
        expect(
          totalCarbsFromSource('off-mixed', {
            carbs: 20,
            fiber: 0,
            energyReconciliation: { statedKcalPer100g: 9999, ...coMacros },
          })
        ).toBe(20);
      });

      it('still prefers carbohydrates-total over the energy hint', () => {
        expect(
          totalCarbsFromSource('off-mixed', {
            carbs: 15,
            fiber: 5,
            offCarbsTotal: 22,
            energyReconciliation: { statedKcalPer100g: 80, ...coMacros },
          })
        ).toBe(22);
      });
    });

    it('clamps negative inputs to 0', () => {
      expect(totalCarbsFromSource('net', { carbs: -5, fiber: -2 })).toBe(0);
      expect(totalCarbsFromSource('total', { carbs: -5, fiber: 0 })).toBe(0);
    });

    it('treats non-finite inputs as 0', () => {
      expect(totalCarbsFromSource('off-mixed', { carbs: NaN as number, fiber: 5 })).toBe(5);
    });
  });

  describe('totalCarbsForFoodSource', () => {
    it('maps each source to its documented convention', () => {
      expect(FOOD_SOURCE_CARBS_CONVENTION).toEqual({
        usda: 'total',
        cnf: 'total',
        openfood: 'off-mixed',
        musclog: 'net',
        ai: 'net',
        aiLabel: 'off-mixed',
      });
    });

    it('leaves USDA carbs unchanged (already total)', () => {
      expect(totalCarbsForFoodSource('usda', { carbs: 30, fiber: 5 })).toBe(30);
    });

    it('adds fiber for Musclog (EU net supermarket scrape)', () => {
      expect(totalCarbsForFoodSource('musclog', { carbs: 25, fiber: 5 })).toBe(30);
    });

    it('resolves Open Food Facts via the off-mixed rule', () => {
      expect(totalCarbsForFoodSource('openfood', { carbs: 25, fiber: 5 })).toBe(30);
      expect(totalCarbsForFoodSource('openfood', { carbs: 28, fiber: 3, offCarbsTotal: 31 })).toBe(
        31
      );
    });

    it('adds fiber for AI estimates (LLM returns net carbs)', () => {
      expect(totalCarbsForFoodSource('ai', { carbs: 20, fiber: 4 })).toBe(24);
    });
  });

  describe('manualEntryCarbsConvention', () => {
    it("maps the 'include fiber' setting to total, off to net", () => {
      expect(manualEntryCarbsConvention(true)).toBe('total');
      expect(manualEntryCarbsConvention(false)).toBe('net');
    });

    it('keeps entered carbs as-is when fiber is included (total)', () => {
      expect(totalCarbsFromSource(manualEntryCarbsConvention(true), { carbs: 30, fiber: 5 })).toBe(
        30
      );
    });

    it('adds fiber when the entered carbs exclude it (net)', () => {
      expect(totalCarbsFromSource(manualEntryCarbsConvention(false), { carbs: 25, fiber: 5 })).toBe(
        30
      );
    });
  });

  describe('digestibleCarbs', () => {
    it('subtracts fiber from total carbs', () => {
      expect(digestibleCarbs(30, 5)).toBe(25);
    });

    it('clamps to 0 when fiber exceeds carbs', () => {
      expect(digestibleCarbs(3, 10)).toBe(0);
    });

    it('treats undefined / non-finite as 0', () => {
      expect(digestibleCarbs(undefined, undefined)).toBe(0);
      expect(digestibleCarbs(20, undefined)).toBe(20);
      expect(digestibleCarbs(NaN, 5)).toBe(0);
    });
  });

  it('round-trips: digestible(total(net)) recovers the net carbs', () => {
    const net = 25;
    const fiber = 6;
    const total = totalCarbsFromSource('net', { carbs: net, fiber });
    expect(digestibleCarbs(total, fiber)).toBe(net);
  });
});
