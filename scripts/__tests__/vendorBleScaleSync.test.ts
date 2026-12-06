import fs from 'fs';
import path from 'path';

import smartScales from '@/data/smartScales.json';

const vendor = require('../vendor-ble-scale-sync') as {
  ADAPTERS: { name: string; entry: string; fixtureFamily: string }[];
  VENDOR_DIR: string;
  verifyVendorTree: () => {
    manifest: {
      repo: string;
      tag: string;
      commit: string;
      license: string;
      adapters: { name: string; entry: string }[];
      rules: Record<string, number>;
      files: Record<string, string>;
    };
    problems: string[];
  };
};

const { manifest, problems } = vendor.verifyVendorTree();

const stripComments = (source: string) => source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

const sourceFiles = Object.keys(manifest.files).filter((file) => file.endsWith('.ts'));

const importSpecifiers = (file: string): string[] =>
  [
    ...stripComments(fs.readFileSync(path.join(vendor.VENDOR_DIR, file), 'utf8')).matchAll(
      /^(?:import|export)\b[^;]*?\bfrom\s+'([^']+)'/gm
    ),
  ].map((match) => match[1]);

describe('vendored BLE Scale Sync', () => {
  it('matches upstream.json byte for byte', () => {
    expect(problems).toEqual([]);
  });

  it('pins a release tag and a full commit of the upstream repository', () => {
    expect(manifest.repo).toBe('https://github.com/KristianP26/ble-scale-sync');
    expect(manifest.tag).toMatch(/^v\d+\.\d+\.\d+$/);
    expect(manifest.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(manifest.license).toBe('GPL-3.0');
  });

  it('ships the upstream licence text', () => {
    expect(
      fs
        .readFileSync(path.join(vendor.VENDOR_DIR, 'LICENSE'), 'utf8')
        .startsWith('GNU GENERAL PUBLIC LICENSE')
    ).toBe(true);
  });

  it('applied every rewrite rule at least once', () => {
    expect(Object.values(manifest.rules).every((count) => count > 0)).toBe(true);
    expect(Object.keys(manifest.rules).length).toBeGreaterThan(5);
  });

  it('keeps Node-only code out of every vendored source file', () => {
    for (const file of sourceFiles) {
      const code = stripComments(fs.readFileSync(path.join(vendor.VENDOR_DIR, file), 'utf8'));
      expect({
        file,
        hit: /\bprocess\b|\brequire\s*\(|\bimport\.meta\b|['"]node:/.test(code),
      }).toEqual({
        file,
        hit: false,
      });
    }
  });

  it('resolves every relative import inside the vendored tree or its shims', () => {
    for (const file of sourceFiles) {
      for (const specifier of importSpecifiers(file).filter((item) => item.startsWith('.'))) {
        const base = path.resolve(vendor.VENDOR_DIR, path.dirname(file), specifier);
        const exists = [`${base}.ts`, path.join(base, 'index.ts')].some((candidate) =>
          fs.existsSync(candidate)
        );
        expect({ file, specifier, exists }).toEqual({ file, specifier, exists: true });
      }
    }
  });

  it('imports only the buffer package and zod from outside the tree', () => {
    for (const file of sourceFiles) {
      for (const specifier of importSpecifiers(file).filter((item) => !item.startsWith('.'))) {
        expect(['buffer', 'zod']).toContain(specifier);
      }
    }
  });

  describe('allowlist and data/smartScales.json', () => {
    const allowlisted = manifest.adapters.map((adapter) => adapter.name).sort();
    const listed = smartScales.scales.map((scale) => scale.adapter).sort();

    it('names the same adapters in both directions', () => {
      expect(listed).toEqual(allowlisted);
      expect(new Set(listed).size).toBe(listed.length);
    });

    it('keeps the script allowlist and upstream.json in step', () => {
      expect(vendor.ADAPTERS.map(({ name, entry }) => ({ name, entry }))).toEqual(
        manifest.adapters
      );
    });

    it('vendors every adapter entry and its fixtures', () => {
      for (const adapter of vendor.ADAPTERS) {
        expect(manifest.files[adapter.entry]).toBeDefined();
        expect(
          Object.keys(manifest.files).some((file) =>
            file.startsWith(`tests/fixtures/${adapter.fixtureFamily}/`)
          )
        ).toBe(true);
      }
    });

    it('claims captured evidence only for an adapter with a captured trace', () => {
      for (const scale of smartScales.scales) {
        const family = vendor.ADAPTERS.find((adapter) => adapter.name === scale.adapter)
          ?.fixtureFamily as string;
        const provenances = Object.keys(manifest.files)
          .filter((file) => file.startsWith(`tests/fixtures/${family}/`))
          .flatMap((file) =>
            [
              ...fs
                .readFileSync(path.join(vendor.VENDOR_DIR, file), 'utf8')
                .matchAll(/provenance: '(\w+)'/g),
            ].map((match) => match[1])
          );
        expect(scale.family).toBe(family);
        expect(scale.evidence === 'captured').toBe(provenances.includes('captured'));
      }
    });
  });
});
