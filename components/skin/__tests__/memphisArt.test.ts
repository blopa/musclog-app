import { MEMPHIS_ART, type MemphisSurface } from 'platework/src/skin/memphisArt';

const SURFACES: MemphisSurface[] = ['screen', 'modal', 'sheet'];
const DRAWS = [0, 1 / 4, 1 / 2, 3 / 4].flatMap((first) =>
  [0, 1 / 3, 2 / 3].flatMap((second) => [0, 1 / 2].map((third) => [first, second, third]))
);

function launchArtFor(draws: number[]) {
  const spy = jest.spyOn(Math, 'random');
  draws.forEach((value) => spy.mockReturnValueOnce(value));
  let art!: typeof import('platework/src/skin/memphisArt').LAUNCH_ART;
  jest.isolateModules(() => {
    art = require('platework/src/skin/memphisArt').LAUNCH_ART;
  });
  spy.mockRestore();
  return art;
}

describe('memphisArt', () => {
  const launches = DRAWS.map(launchArtFor);

  it('has four different drawings', () => {
    expect(MEMPHIS_ART).toHaveLength(4);
    for (const key of ['line', 'outline', 'curve', 'dots'] as const) {
      expect(new Set(MEMPHIS_ART.map((art) => art[key])).size).toBe(4);
    }
  });

  it('gives screens, modals and sheets three different drawings at every launch', () => {
    for (const art of launches) {
      expect(new Set(SURFACES.map((surface) => art[surface])).size).toBe(3);
    }
  });

  it('can put any drawing on any surface', () => {
    for (const surface of SURFACES) {
      expect(new Set(launches.map((art) => art[surface].line))).toEqual(
        new Set(MEMPHIS_ART.map((art) => art.line))
      );
    }
  });
});
