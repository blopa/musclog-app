import { MEMPHIS_ART } from '@/components/skin/memphisArt';

function artPickedWith(random: number) {
  const spy = jest.spyOn(Math, 'random').mockReturnValue(random);
  let art: unknown;
  jest.isolateModules(() => {
    art = require('@/components/skin/memphisArt').LAUNCH_ART;
  });
  spy.mockRestore();
  return art;
}

describe('memphisArt', () => {
  it('has four different drawings', () => {
    expect(MEMPHIS_ART).toHaveLength(4);
    for (const key of ['line', 'outline', 'curve', 'dots'] as const) {
      expect(new Set(MEMPHIS_ART.map((art) => art[key])).size).toBe(4);
    }
  });

  it('can launch with any of them', () => {
    expect([0, 0.25, 0.5, 0.999].map(artPickedWith)).toEqual(MEMPHIS_ART);
  });
});
