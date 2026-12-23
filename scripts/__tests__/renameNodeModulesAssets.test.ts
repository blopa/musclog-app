import fs from 'node:fs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const { findNodeModulesPaths, listTextFiles, renameNodeModulesAssets, rewriteReferences } =
  require('../rename-node-modules-assets') as {
    findNodeModulesPaths: (distDir: string) => string[];
    listTextFiles: (distDir: string) => string[];
    renameNodeModulesAssets: (options: { distDir: string; log?: (line: string) => void }) => {
      moved: number;
      rewritten: number;
    };
    rewriteReferences: (source: string) => string;
  };

const BINARY = Buffer.from([0xff, 0xd8, 0x00, 0x80, 0xfe, 0x9c]);

describe('rename-node-modules-assets', () => {
  let distDir: string;

  beforeEach(() => {
    distDir = mkdtempSync(path.join(tmpdir(), 'musclog-rename-assets-'));
  });

  afterEach(() => {
    rmSync(distDir, { force: true, recursive: true });
  });

  const writeFileAt = (relative: string, body: string | Buffer) => {
    const file = path.join(distDir, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, body);
  };

  const readFileAt = (relative: string) => fs.readFileSync(path.join(distDir, relative));

  const exists = (relative: string) => fs.existsSync(path.join(distDir, relative));

  describe('moving the folder', () => {
    it('moves package assets to assets/vendor with identical bytes for binary files', () => {
      writeFileAt('assets/node_modules/pkg/f.png', BINARY);

      renameNodeModulesAssets({ distDir });

      expect(readFileAt('assets/vendor/pkg/f.png').equals(BINARY)).toBe(true);
      expect(exists('assets/node_modules')).toBe(false);
    });
  });

  describe('rewriting references', () => {
    it('rewrites both root-relative and bare references in html, js, css and json files', () => {
      writeFileAt('assets/node_modules/pkg/a.ttf', BINARY);
      writeFileAt('index.html', '<link href="/assets/node_modules/pkg/a.ttf">');
      writeFileAt('_expo/app.js', 'load("assets/node_modules/pkg/a.ttf")');
      writeFileAt('_expo/site.css', 'src: url(/assets/node_modules/pkg/a.ttf);');
      writeFileAt('_expo/map.json', '{"font":"assets/node_modules/pkg/a.ttf"}');

      renameNodeModulesAssets({ distDir });

      expect(readFileAt('index.html').toString()).toBe('<link href="/assets/vendor/pkg/a.ttf">');
      expect(readFileAt('_expo/app.js').toString()).toBe('load("assets/vendor/pkg/a.ttf")');
      expect(readFileAt('_expo/site.css').toString()).toBe('src: url(/assets/vendor/pkg/a.ttf);');
      expect(readFileAt('_expo/map.json').toString()).toBe('{"font":"assets/vendor/pkg/a.ttf"}');
    });

    it('leaves a file without references byte-identical', () => {
      writeFileAt('assets/node_modules/pkg/a.ttf', BINARY);
      const untouched = '  body {  color: red; }\r\n';
      writeFileAt('_expo/plain.css', untouched);

      renameNodeModulesAssets({ distDir });

      expect(readFileAt('_expo/plain.css').toString()).toBe(untouched);
    });

    it('does not touch a bare node_modules path that has no assets/ before it', () => {
      writeFileAt('assets/node_modules/pkg/a.ttf', BINARY);
      const source = 'require("node_modules/expo-router/x.js")';
      writeFileAt('_expo/app.js', source);

      renameNodeModulesAssets({ distDir });

      expect(readFileAt('_expo/app.js').toString()).toBe(source);
    });

    it('does not rewrite binary files that happen to contain the reference', () => {
      const bytes = Buffer.concat([BINARY, Buffer.from('assets/node_modules/x')]);
      writeFileAt('assets/node_modules/pkg/a.png', BINARY);
      writeFileAt('_expo/image.png', bytes);

      renameNodeModulesAssets({ distDir });

      expect(readFileAt('_expo/image.png').equals(bytes)).toBe(true);
    });
  });

  describe('counts and log', () => {
    it('returns moved and rewritten counts and logs one line', () => {
      writeFileAt('assets/node_modules/a/one.png', BINARY);
      writeFileAt('assets/node_modules/a/two.png', BINARY);
      writeFileAt('index.html', '<img src="/assets/node_modules/a/one.png">');
      writeFileAt('_expo/app.js', 'x("assets/node_modules/a/two.png")');
      writeFileAt('_expo/style.css', 'body{}');
      const log = jest.fn();

      const result = renameNodeModulesAssets({ distDir, log });

      expect(result).toEqual({ moved: 2, rewritten: 2 });
      expect(log).toHaveBeenCalledTimes(1);
      expect(log.mock.calls[0][0]).toContain('moved 2 files to assets/vendor');
      expect(log.mock.calls[0][0]).toContain('rewrote 2 files');
    });

    it('is idempotent: a second run moves and rewrites nothing', () => {
      writeFileAt('assets/node_modules/a/one.png', BINARY);
      writeFileAt('index.html', '<img src="/assets/node_modules/a/one.png">');
      renameNodeModulesAssets({ distDir });

      const result = renameNodeModulesAssets({ distDir });

      expect(result).toEqual({ moved: 0, rewritten: 0 });
      expect(readFileAt('index.html').toString()).toBe('<img src="/assets/vendor/a/one.png">');
    });

    it('is a no-op when there is no assets/node_modules folder', () => {
      writeFileAt('index.html', '<p>hello</p>');
      const log = jest.fn();

      const result = renameNodeModulesAssets({ distDir, log });

      expect(result).toEqual({ moved: 0, rewritten: 0 });
      expect(log.mock.calls[0][0]).toContain('no assets/node_modules folder');
      expect(exists('assets/vendor')).toBe(false);
    });
  });

  describe('refusals', () => {
    it('throws and leaves assets/node_modules in place when assets/vendor already exists', () => {
      writeFileAt('assets/node_modules/a/one.png', BINARY);
      writeFileAt('assets/vendor/b/two.png', BINARY);

      expect(() => renameNodeModulesAssets({ distDir })).toThrow(/already exists/);
      expect(exists('assets/node_modules/a/one.png')).toBe(true);
    });

    it('throws naming the file that still contains assets/node_modules without a trailing slash', () => {
      writeFileAt('assets/node_modules/a/one.png', BINARY);
      writeFileAt('_expo/app.js', 'const base = "assets/node_modules" + "/a";');

      expect(() => renameNodeModulesAssets({ distDir })).toThrow(
        /_expo\/app\.js still names assets\/node_modules/
      );
    });

    it('throws naming a node_modules folder that remains outside assets', () => {
      writeFileAt('assets/node_modules/a/one.png', BINARY);
      writeFileAt('dist-extra/foo/node_modules/x.txt', 'plain');

      expect(() => renameNodeModulesAssets({ distDir })).toThrow(
        /foo\/node_modules\/x\.txt still has a node_modules folder/
      );
    });
  });

  describe('rewriteReferences', () => {
    it('rewrites every reference with or without a leading slash', () => {
      expect(rewriteReferences('a assets/node_modules/b/c.js and /assets/node_modules/d.png')).toBe(
        'a assets/vendor/b/c.js and /assets/vendor/d.png'
      );
    });

    it('returns the source unchanged when there is no reference', () => {
      const source = 'node_modules/expo-router/x.js';

      expect(rewriteReferences(source)).toBe(source);
    });
  });

  describe('findNodeModulesPaths and listTextFiles', () => {
    it('finds every path with a node_modules segment, and only those', () => {
      writeFileAt('node_modules/x.js', 'x');
      writeFileAt('a/node_modules/b.js', 'x');
      writeFileAt('assets/node_modules/pkg/f.png', BINARY);
      writeFileAt('node_modules_x/y.js', 'x');
      writeFileAt('my.node_modules.txt', 'x');

      expect(findNodeModulesPaths(distDir).sort()).toEqual([
        'a/node_modules/b.js',
        'assets/node_modules/pkg/f.png',
        'node_modules/x.js',
      ]);
    });

    it('lists only files with a text extension', () => {
      writeFileAt('index.html', '<p></p>');
      writeFileAt('_expo/app.js', 'x');
      writeFileAt('_expo/font.ttf', BINARY);
      writeFileAt('_expo/image.png', BINARY);

      const names = listTextFiles(distDir).map((file) => path.basename(file));

      expect(names.sort()).toEqual(['app.js', 'index.html']);
    });
  });
});
