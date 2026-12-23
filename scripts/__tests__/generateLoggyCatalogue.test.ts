import fs from 'node:fs';
import path from 'node:path';

type Node = { tag: 'g'; id: string; children: Node[] } | { tag: 'path'; cls: string; d: string };

type CatalogueData = {
  palette: { cls: string; declarations: Record<string, string>; note: string }[];
  faceOrder: string[];
  faces: Record<string, Node>;
  parts: Record<string, Node>;
  poses: Record<string, { viewBox: string; face: string; upper: string[]; layers: unknown[] }>;
  bounds: Record<string, number[]>;
};

const { OUTPUT_FILE, buildCatalogueData, pathBounds, serializeCatalogue } =
  require('../generate-loggy-catalogue') as {
    OUTPUT_FILE: string;
    buildCatalogueData: () => CatalogueData;
    pathBounds: (d: string) => number[];
    serializeCatalogue: (data?: CatalogueData) => string;
  };

const PARTS_DIR = path.join(__dirname, '..', '..', 'assets', 'avatars', 'loggy-parts');
const manifest = JSON.parse(fs.readFileSync(path.join(PARTS_DIR, 'poses.json'), 'utf8'));
const data = buildCatalogueData();

function classesOf(node: Node): string[] {
  return node.tag === 'path' ? [node.cls] : node.children.flatMap(classesOf);
}

describe('Loggy catalogue data (.rnstorybook/loggy)', () => {
  it('is the committed file, so a part, face or colour change needs npm run generate-loggy', () => {
    expect(fs.readFileSync(OUTPUT_FILE, 'utf8')).toBe(serializeCatalogue(data));
  });

  it('holds every pose of poses.json and every face in faceOrder', () => {
    expect(Object.keys(data.poses)).toEqual(Object.keys(manifest.poses));
    expect(data.faceOrder).toEqual(manifest.faceOrder);
    expect(Object.keys(data.faces)).toEqual(manifest.faceOrder);

    for (const pose of Object.values(data.poses)) {
      expect(data.faceOrder).toContain(pose.face);
    }
  });

  it('holds every part file of the library and nothing else', () => {
    const onDisk = fs
      .readdirSync(PARTS_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !['animations', 'faces'].includes(entry.name))
      .flatMap((entry) =>
        fs
          .readdirSync(path.join(PARTS_DIR, entry.name))
          .filter((file) => file.endsWith('.svg'))
          .map((file) => `${entry.name}/${file.replace(/\.svg$/, '')}`)
      )
      .sort();

    expect(Object.keys(data.parts).sort()).toEqual(onDisk);
    expect(Object.keys(data.bounds).sort()).toEqual(onDisk);
  });

  it('names a known part in every layer of every pose', () => {
    const refs = (layers: unknown[]): string[] =>
      layers.flatMap((layer) => {
        if (typeof layer === 'string') {
          return layer === '@face' ? [] : [layer];
        }

        return refs((layer as { children: unknown[] }).children);
      });

    for (const pose of Object.values(data.poses)) {
      for (const ref of refs(pose.layers)) {
        expect(data.parts[ref]).toBeDefined();
      }
    }
  });

  it('draws only with classes the palette defines', () => {
    const palette = new Set(data.palette.map((entry) => entry.cls));
    const drawn = [...Object.values(data.parts), ...Object.values(data.faces)].flatMap(classesOf);

    expect(drawn.length).toBeGreaterThan(0);

    for (const cls of drawn) {
      expect(palette.has(cls)).toBe(true);
    }
  });

  it('gives every part a box that holds its own drawing', () => {
    for (const [ref, box] of Object.entries(data.bounds)) {
      expect(box).toHaveLength(4);
      expect(box[2]).toBeGreaterThan(box[0]);
      expect(box[3]).toBeGreaterThan(box[1]);
      expect(ref).toBeTruthy();
    }
  });
});

describe('pathBounds', () => {
  it('reads absolute and relative commands and ignores the closing one', () => {
    expect(pathBounds('M10 20 L30 5 H40 V50 z')).toEqual([10, 5, 40, 50]);
    expect(pathBounds('m10 20 l20 -15 h10 v45 z')).toEqual([10, 5, 40, 50]);
  });

  it('includes control points, which only widens the box', () => {
    expect(pathBounds('M0 0 C10 -5 20 15 30 10')).toEqual([0, -5, 30, 15]);
    expect(pathBounds('M0 0 q5 -8 10 0')).toEqual([0, -8, 10, 0]);
  });

  it('reads numbers written without separators', () => {
    expect(pathBounds('M1.5.5-2 3')).toEqual([-2, 0.5, 1.5, 3]);
  });

  it('refuses a command the library does not draw with', () => {
    expect(() => pathBounds('M0 0 A5 5 0 0 1 10 0')).toThrow('Cannot read the path command "A"');
    expect(() => pathBounds('M0 0 S5 5 10 0')).toThrow('Cannot read the path command "S"');
  });
});
