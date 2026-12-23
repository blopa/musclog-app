import fs from 'node:fs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const { CHUNK_DIRECTORY, partFileName, patchHtml, splitChunkSource, splitLargeChunks } =
  require('../split-large-web-chunks') as {
    CHUNK_DIRECTORY: string;
    partFileName: (fileName: string, partNumber: number) => string;
    patchHtml: (
      html: string,
      fileName: string,
      partNames: string[]
    ) => { html: string; scriptTags: number };
    splitChunkSource: (source: string, partBytes?: number) => string[];
    splitLargeChunks: (options: {
      distDir: string;
      splitAboveBytes?: number;
      partBytes?: number;
      log?: (line: string) => void;
    }) => { fileName: string; partNames: string[] }[];
  };

const CHUNK = '__common-abc.js';
const URL_PREFIX = `/${CHUNK_DIRECTORY.split(path.sep).join('/')}/`;

const moduleLine = (index: number) => `__d(function(){var a${index}=${index};},${index},[]);`;

const scriptTag = (name: string) => `<script defer="" src="${URL_PREFIX}${name}"></script>`;

const preloadTag = (name: string) =>
  `<link rel="preload" href="${URL_PREFIX}${name}" as="script"/>`;

const moduleCount = (text: string) =>
  text.split('\n').filter((line) => line.startsWith('__d(')).length;

describe('split-large-web-chunks', () => {
  describe('partFileName', () => {
    it('keeps the original name for the first part', () => {
      expect(partFileName(CHUNK, 1)).toBe(CHUNK);
    });

    it('numbers later parts before the .js extension', () => {
      expect(partFileName(CHUNK, 2)).toBe('__common-abc-part2.js');
    });
  });

  describe('splitChunkSource', () => {
    const preamble = 'var preamble = true;\nvar other = 2;\n';
    const source = `${preamble}${Array.from({ length: 12 }, (_, index) => moduleLine(index)).join('\n')}\n`;

    it('joins back to the original source', () => {
      const parts = splitChunkSource(source, 120);

      expect(parts.length).toBeGreaterThan(1);
      expect(parts.join('')).toBe(source);
    });

    it('keeps every part except the last within the byte budget', () => {
      const parts = splitChunkSource(source, 120);

      for (const part of parts.slice(0, -1)) {
        expect(Buffer.byteLength(part)).toBeLessThanOrEqual(120);
      }
    });

    it('starts every later part at a module registration', () => {
      const parts = splitChunkSource(source, 120);

      for (const part of parts.slice(1)) {
        expect(part.startsWith('__d(')).toBe(true);
      }
    });

    it('keeps the preamble lines in the first part', () => {
      const parts = splitChunkSource(source, 120);

      expect(parts[0].startsWith(preamble)).toBe(true);
    });

    it('keeps a multi-line module together with its first line', () => {
      const multiLine = [
        '__d(function(){',
        'var inner = 1;',
        'var more = inner + 1;',
        '},1,[]);',
      ].join('\n');
      const filler = Array.from({ length: 6 }, (_, index) => moduleLine(index)).join('\n');
      const parts = splitChunkSource(`${filler}\n${multiLine}\n`, 120);

      const holder = parts.find((part) => part.includes('var inner = 1;'));
      expect(holder).toContain('},1,[]);');
      expect(holder?.indexOf('__d(function(){')).toBeLessThan(holder?.indexOf('var more') ?? -1);
      expect(parts.join('')).toBe(`${filler}\n${multiLine}\n`);
    });

    it('keeps a module larger than the budget whole in its own part', () => {
      const big = `__d(function(){var s="${'x'.repeat(200)}";},1,[]);`;
      const source = `${moduleLine(0)}\n${big}\n${moduleLine(2)}\n`;
      const parts = splitChunkSource(source, 120);

      expect(parts.some((part) => part.trimEnd() === big)).toBe(true);
    });

    it('returns the source as one part when it is smaller than the budget', () => {
      const small = `${moduleLine(0)}\n`;

      expect(splitChunkSource(small, 1000)).toEqual([small]);
    });

    it('preserves the number of module registrations across parts', () => {
      const parts = splitChunkSource(source, 120);
      const total = parts.reduce((sum, part) => sum + moduleCount(part), 0);

      expect(total).toBe(moduleCount(source));
    });
  });

  describe('patchHtml', () => {
    it('adds one copy of the script and preload tags per part, after the original', () => {
      const html = `<head>${preloadTag(CHUNK)}${scriptTag(CHUNK)}</head>`;
      const result = patchHtml(html, CHUNK, ['__common-abc-part2.js', '__common-abc-part3.js']);

      expect(result.scriptTags).toBe(1);
      expect(result.html).toBe(
        `<head>${preloadTag(CHUNK)}${preloadTag('__common-abc-part2.js')}${preloadTag('__common-abc-part3.js')}` +
          `${scriptTag(CHUNK)}${scriptTag('__common-abc-part2.js')}${scriptTag('__common-abc-part3.js')}</head>`
      );
    });

    it('returns HTML that does not mention the file unchanged', () => {
      const html = `<head>${scriptTag('other.js')}</head>`;

      expect(patchHtml(html, CHUNK, ['__common-abc-part2.js'])).toEqual({ html, scriptTags: 0 });
    });

    it('leaves the tags of another chunk untouched', () => {
      const other = scriptTag('__common-xyz.js');
      const html = `${other}${scriptTag(CHUNK)}`;
      const result = patchHtml(html, CHUNK, ['__common-abc-part2.js']);

      expect(result.html.startsWith(other)).toBe(true);
      expect(result.html).not.toContain('__common-xyz-part2.js');
    });
  });

  describe('splitLargeChunks', () => {
    const SPLIT_ABOVE = 300;
    const PART = 120;
    let distDir: string;
    let chunkDir: string;
    let chunkSource: string;

    beforeEach(() => {
      distDir = mkdtempSync(path.join(tmpdir(), 'musclog-split-chunks-'));
      chunkDir = path.join(distDir, CHUNK_DIRECTORY);
      fs.mkdirSync(chunkDir, { recursive: true });
      chunkSource = `var preamble = true;\n${Array.from({ length: 12 }, (_, index) => moduleLine(index)).join('\n')}\n`;
      fs.writeFileSync(path.join(chunkDir, CHUNK), chunkSource);
    });

    afterEach(() => {
      rmSync(distDir, { force: true, recursive: true });
    });

    const writePage = (relative: string, body: string) => {
      const file = path.join(distDir, relative);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, body);
    };

    const pageWithChunk = (name: string) =>
      `<html><head>${preloadTag(name)}${scriptTag(name)}</head><body></body></html>`;

    it('writes the parts beside the chunk and keeps the first part under the original name', () => {
      writePage('index.html', pageWithChunk(CHUNK));

      const [result] = splitLargeChunks({ distDir, splitAboveBytes: SPLIT_ABOVE, partBytes: PART });

      expect(result.partNames.length).toBeGreaterThan(0);
      for (const name of result.partNames) {
        expect(fs.existsSync(path.join(chunkDir, name))).toBe(true);
      }
      const parts = [CHUNK, ...result.partNames].map((name) =>
        fs.readFileSync(path.join(chunkDir, name), 'utf8')
      );
      expect(parts.join('')).toBe(chunkSource);
    });

    it('lists the parts after the original tag in every html page, in order', () => {
      writePage('index.html', pageWithChunk(CHUNK));
      writePage('about/index.html', pageWithChunk(CHUNK));

      const [result] = splitLargeChunks({ distDir, splitAboveBytes: SPLIT_ABOVE, partBytes: PART });
      const expectedScripts = [CHUNK, ...result.partNames].map(scriptTag).join('');

      for (const page of ['index.html', 'about/index.html']) {
        const html = fs.readFileSync(path.join(distDir, page), 'utf8');
        expect(html).toContain(expectedScripts);
      }
    });

    it('returns the chunk name and its part names', () => {
      writePage('index.html', pageWithChunk(CHUNK));

      const result = splitLargeChunks({ distDir, splitAboveBytes: SPLIT_ABOVE, partBytes: PART });

      expect(result).toHaveLength(1);
      expect(result[0].fileName).toBe(CHUNK);
      expect(result[0].partNames).toEqual(
        result[0].partNames.map((_name, index) => partFileName(CHUNK, index + 2))
      );
    });

    it('changes nothing and returns an empty list on a second run', () => {
      writePage('index.html', pageWithChunk(CHUNK));
      splitLargeChunks({ distDir, splitAboveBytes: SPLIT_ABOVE, partBytes: PART });
      const htmlAfterFirst = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
      const filesAfterFirst = fs.readdirSync(chunkDir).sort();

      const second = splitLargeChunks({ distDir, splitAboveBytes: SPLIT_ABOVE, partBytes: PART });

      expect(second).toEqual([]);
      expect(fs.readFileSync(path.join(distDir, 'index.html'), 'utf8')).toBe(htmlAfterFirst);
      expect(fs.readdirSync(chunkDir).sort()).toEqual(filesAfterFirst);
    });

    it('returns an empty list and writes nothing when no chunk is over the limit', () => {
      writePage('index.html', pageWithChunk(CHUNK));
      const before = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');

      const result = splitLargeChunks({ distDir, splitAboveBytes: 1_000_000, partBytes: PART });

      expect(result).toEqual([]);
      expect(fs.readdirSync(chunkDir)).toEqual([CHUNK]);
      expect(fs.readFileSync(path.join(distDir, 'index.html'), 'utf8')).toBe(before);
    });

    it('returns an empty list when the chunk directory does not exist', () => {
      fs.rmSync(path.join(distDir, '_expo'), { force: true, recursive: true });

      expect(splitLargeChunks({ distDir, splitAboveBytes: SPLIT_ABOVE, partBytes: PART })).toEqual(
        []
      );
    });

    it('throws when a chunk over the limit is loaded by no page, and writes nothing', () => {
      writePage('index.html', '<html><body>no scripts</body></html>');
      const before = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');

      expect(() =>
        splitLargeChunks({ distDir, splitAboveBytes: SPLIT_ABOVE, partBytes: PART })
      ).toThrow(/loaded on demand/);
      expect(fs.readdirSync(chunkDir)).toEqual([CHUNK]);
      expect(fs.readFileSync(path.join(distDir, 'index.html'), 'utf8')).toBe(before);
    });

    it('throws naming the html page that mentions the chunk without a script tag', () => {
      writePage('index.html', pageWithChunk(CHUNK));
      writePage('about/index.html', `<html><!-- ${URL_PREFIX}${CHUNK} --></html>`);

      expect(() =>
        splitLargeChunks({ distDir, splitAboveBytes: SPLIT_ABOVE, partBytes: PART })
      ).toThrow(/about[/\\]index\.html/);
      expect(fs.readdirSync(chunkDir)).toEqual([CHUNK]);
    });

    it('throws when a part would not be valid JavaScript', () => {
      fs.writeFileSync(
        path.join(chunkDir, CHUNK),
        `var broken = "unterminated;\n${Array.from({ length: 12 }, (_, index) => moduleLine(index)).join('\n')}\n`
      );
      writePage('index.html', pageWithChunk(CHUNK));

      expect(() =>
        splitLargeChunks({ distDir, splitAboveBytes: SPLIT_ABOVE, partBytes: PART })
      ).toThrow(/is not valid JavaScript/);
    });
  });
});
