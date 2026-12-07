import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { sampleLoggyLayer } from '@/utils/loggyAnimation';

const { generateAll, readAnimation, SOURCE_DIR } =
  require('../../scripts/generate-loggy-animated') as {
    generateAll: () => Promise<Record<string, string>>;
    readAnimation: (css: string) => {
      loopMs: number;
      layers: Record<string, Parameters<typeof sampleLoggyLayer>[0]>;
    };
    SOURCE_DIR: string;
  };

const svgs = readdirSync(SOURCE_DIR).filter((name) => name.endsWith('.svg'));

function animationOf(svg: string) {
  const source = readFileSync(join(SOURCE_DIR, svg), 'utf8');

  return readAnimation(/<style>([\s\S]*?)<\/style>/.exec(source)?.[1] ?? '');
}

describe('generated animated Loggy', () => {
  it('is up to date with the SVGs', async () => {
    const generated = await generateAll();

    expect(Object.keys(generated)).toHaveLength(svgs.length + 2);
    expect(Object.keys(generated).filter((file) => file.endsWith('Animated.tsx'))).toHaveLength(
      svgs.length
    );

    for (const [path, contents] of Object.entries(generated)) {
      expect({ path, same: readFileSync(path, 'utf8') === contents }).toEqual({ path, same: true });
    }
  }, 60_000);

  it.each(svgs)('%s opens and closes on the still frame', (svg) => {
    const { layers } = animationOf(svg);
    const identity = [1, 0, 0, 1, 0, 0];

    for (const layer of Object.values(layers)) {
      for (const time of [0, layer.durationMs]) {
        const { matrix, opacity } = sampleLoggyLayer(layer, time);

        expect(matrix.map((value) => Math.round(value * 1e9) / 1e9 + 0)).toEqual(identity);
        expect(opacity).toBe(1);
      }
    }
  });

  it.each(svgs)('%s runs every layer on one loop', (svg) => {
    const { loopMs, layers } = animationOf(svg);

    expect(Object.keys(layers).length).toBeGreaterThan(0);

    for (const layer of Object.values(layers)) {
      expect(loopMs % layer.durationMs).toBe(0);
    }
  });
});

describe('the bench press', () => {
  const { loopMs, layers } = animationOf('loggy-benching.svg');
  const press = [
    'arm-l',
    'forearm-l',
    'palm-l',
    'hand-l',
    'arm-r',
    'forearm-r',
    'palm-r',
    'hand-r',
    'barbell',
  ] as const;

  const at = (id: string, time: number, [x, y]: readonly [number, number]) => {
    const [a, b, c, d, e, f] = sampleLoggyLayer(layers[id], time).matrix;

    return [a * x + c * y + e, b * x + d * y + f] as const;
  };
  const gap = (p: readonly [number, number], q: readonly [number, number]) =>
    Math.hypot(p[0] - q[0], p[1] - q[1]);

  it('holds at the bottom from 42% to 50% and returns to the top at 80%', () => {
    const frames = layers.barbell.frames;
    const bottom = frames.find((frame) => frame.at === 0.42);
    const held = frames.find((frame) => frame.at === 0.5);
    const top = frames.find((frame) => frame.at === 0.8);
    expect(loopMs).toBe(2800);
    expect(bottom?.args).toEqual(held?.args);
    expect(bottom?.args).not.toEqual(frames[0].args);
    expect(top?.args).toEqual(frames[0].args);
  });

  it('moves arms, fists and bar on one timing', () => {
    const timing = (id: string) => ({
      durationMs: layers[id].durationMs,
      easing: layers[id].easing,
      stops: layers[id].frames.map((frame) => frame.at),
    });

    for (const id of press) {
      expect({ id, ...timing(id) }).toEqual({ id, ...timing('barbell') });
    }
  });

  it('holds the bar between each palm and its fingers', () => {
    const { poses } = JSON.parse(
      readFileSync(join(SOURCE_DIR, '../loggy-parts/poses.json'), 'utf8')
    ) as { poses: { benching: { layers: unknown[] } } };
    const order = (part: string) => poses.benching.layers.indexOf(`${part}/benching`);

    for (const side of ['l', 'r']) {
      expect(order(`palm-${side}`)).toBeGreaterThan(-1);
      expect(order(`palm-${side}`)).toBeLessThan(order('barbell'));
      expect(order(`hand-${side}`)).toBeGreaterThan(order('barbell'));
      expect(layers[`palm-${side}`].frames).toEqual(layers[`hand-${side}`].frames);
    }
  });

  it.each([
    { side: 'l', wrist: [91.5, 235.55], grip: [99.92, 205.54] },
    { side: 'r', wrist: [361.8, 278.8], grip: [361, 252.5] },
  ] as const)('keeps the $side wrist and the bar in the fist', ({ side, wrist, grip }) => {
    let wristGap = 0;
    let barGap = 0;
    let travel = 0;

    for (let time = 0; time < loopMs; time += 10) {
      const onForearm = at(`arm-${side}`, time, at(`forearm-${side}`, time, wrist));

      wristGap = Math.max(wristGap, gap(onForearm, at(`hand-${side}`, time, wrist)));
      barGap = Math.max(barGap, gap(at('barbell', time, grip), at(`hand-${side}`, time, grip)));
      travel = Math.max(travel, gap(at(`hand-${side}`, time, wrist), wrist));
    }

    expect(wristGap).toBeLessThan(0.6);
    expect(barGap).toBeLessThan(0.6);
    expect(travel).toBeGreaterThan(60);
  });
});
