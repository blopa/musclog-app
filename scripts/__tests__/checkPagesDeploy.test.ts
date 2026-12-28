import fs from 'node:fs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const {
  MAX_FILE_BYTES,
  MAX_FILE_COUNT,
  REQUIRED_FILES,
  checkPagesDeploy,
  deployProblems,
  isSkippedByWrangler,
  listFiles,
} = require('../check-pages-deploy') as {
  MAX_FILE_BYTES: number;
  MAX_FILE_COUNT: number;
  REQUIRED_FILES: string[];
  checkPagesDeploy: (options: { distDir: string; log?: (line: string) => void }) => {
    fileCount: number;
    largest: { path: string; size: number };
  };
  deployProblems: (files: { path: string; size: number }[]) => string[];
  isSkippedByWrangler: (filePath: string) => boolean;
  listFiles: (directory: string) => { path: string; size: number }[];
};

const healthyFiles = () => REQUIRED_FILES.map((file) => ({ path: file, size: 10 }));

describe('check-pages-deploy', () => {
  describe('deployProblems', () => {
    it('reports no problem for a complete, small export', () => {
      expect(deployProblems(healthyFiles())).toEqual([]);
    });

    it.each(REQUIRED_FILES)('reports %s when it is missing', (missing) => {
      const files = healthyFiles().filter((file) => file.path !== missing);

      expect(deployProblems(files)).toEqual([`${missing} is missing from the export`]);
    });

    it('reports a file just over the per-file limit by path', () => {
      const files = [...healthyFiles(), { path: '_expo/big.js', size: MAX_FILE_BYTES + 1 }];
      const problems = deployProblems(files);

      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain('_expo/big.js is 25.0 MiB');
      expect(problems[0]).toContain('allows 25.0 MiB per file');
    });

    it('accepts a file exactly at the per-file limit', () => {
      const files = [...healthyFiles(), { path: '_expo/exact.js', size: MAX_FILE_BYTES }];

      expect(deployProblems(files)).toEqual([]);
    });

    it('reports the file count when there are more files than allowed', () => {
      const fillers = Array.from(
        { length: MAX_FILE_COUNT + 1 - REQUIRED_FILES.length },
        (_, index) => ({
          path: `page-${index}.html`,
          size: 1,
        })
      );
      const problems = deployProblems([...healthyFiles(), ...fillers]);

      expect(problems).toEqual([
        `${MAX_FILE_COUNT + 1} files, Cloudflare Pages allows ${MAX_FILE_COUNT} on the free plan`,
      ]);
    });

    it('accepts exactly the maximum file count', () => {
      const fillers = Array.from(
        { length: MAX_FILE_COUNT - REQUIRED_FILES.length },
        (_, index) => ({
          path: `page-${index}.html`,
          size: 1,
        })
      );

      expect(deployProblems([...healthyFiles(), ...fillers])).toEqual([]);
    });

    it('lists five oversized files and then how many more are over the limit', () => {
      const oversized = Array.from({ length: 7 }, (_, index) => ({
        path: `_expo/huge-${index}.js`,
        size: MAX_FILE_BYTES + 1,
      }));
      const problems = deployProblems([...healthyFiles(), ...oversized]);

      for (const file of oversized.slice(0, 5)) {
        expect(problems.some((problem) => problem.startsWith(file.path))).toBe(true);
      }
      expect(problems).toContain('2 more files are over the per-file limit');
      expect(problems.some((problem) => problem.includes('_expo/huge-5.js'))).toBe(false);
    });
  });

  describe('files wrangler would skip', () => {
    it.each([
      'assets/node_modules/a/b.ttf',
      'x/.git/config',
      'a/.DS_Store',
      'functions/x.js',
      '_routes.json',
      '_worker.js',
      '.wrangler/x',
    ])('reports %s by path', (skipped) => {
      const files = [...healthyFiles(), { path: skipped, size: 1 }];

      expect(deployProblems(files)).toEqual([
        expect.stringContaining(`${skipped} is never uploaded by wrangler pages deploy`),
      ]);
    });

    it.each([
      'assets/vendor/a.ttf',
      '_headers',
      '_redirects',
      'src/functions/x.js',
      'node_modules_x/y.js',
      'my.git.txt',
    ])('does not report %s', (kept) => {
      const files = [...healthyFiles(), { path: kept, size: 1 }];

      expect(deployProblems(files)).toEqual([]);
    });

    it('lists five skipped files and then how many more would not be uploaded', () => {
      const skipped = Array.from({ length: 7 }, (_, index) => ({
        path: `page-${index}/.git/config`,
        size: 1,
      }));
      const problems = deployProblems([...healthyFiles(), ...skipped]);

      expect(problems).toHaveLength(6);
      for (const file of skipped.slice(0, 5)) {
        expect(problems.some((problem) => problem.startsWith(file.path))).toBe(true);
      }
      expect(problems).toContain('2 more files would not be uploaded');
    });

    it.each([
      ['assets/node_modules/a/b.ttf', true],
      ['x/.git/config', true],
      ['a/.DS_Store', true],
      ['functions/x.js', true],
      ['_routes.json', true],
      ['_worker.js', true],
      ['.wrangler/x', true],
      ['assets/vendor/a.ttf', false],
      ['_headers', false],
      ['_redirects', false],
      ['src/functions/x.js', false],
      ['node_modules_x/y.js', false],
      ['my.git.txt', false],
    ])('isSkippedByWrangler(%s) is %s', (filePath, expected) => {
      expect(isSkippedByWrangler(filePath)).toBe(expected);
    });
  });

  describe('public/_redirects', () => {
    it('sends the old unprefixed blog addresses to their /en/blog URLs with a 301', () => {
      const rules = fs
        .readFileSync(path.join(__dirname, '..', '..', 'public', '_redirects'), 'utf8')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

      expect(rules).toEqual(['/blog /en/blog 301', '/blog/* /en/blog/:splat 301']);
    });
  });

  describe('listFiles and checkPagesDeploy on disk', () => {
    let distDir: string;

    beforeEach(() => {
      distDir = mkdtempSync(path.join(tmpdir(), 'musclog-pages-deploy-'));
    });

    afterEach(() => {
      rmSync(distDir, { force: true, recursive: true });
    });

    const writeFileAt = (relative: string, body: string) => {
      const file = path.join(distDir, relative);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, body);
    };

    const writeHealthyExport = () => {
      for (const file of REQUIRED_FILES) {
        writeFileAt(file, 'x'.repeat(10));
      }
    };

    it('returns relative POSIX paths with sizes, including dot folders and nested directories', () => {
      writeFileAt('index.html', 'abc');
      writeFileAt('.well-known/assetlinks.json', '12345');
      writeFileAt('_expo/static/js/web/app.js', '1234567');

      const files = listFiles(distDir);

      expect(files).toHaveLength(3);
      expect(files).toEqual(
        expect.arrayContaining([
          { path: '.well-known/assetlinks.json', size: 5 },
          { path: '_expo/static/js/web/app.js', size: 7 },
          { path: 'index.html', size: 3 },
        ])
      );
    });

    it('returns the file count and logs one line when every required file is present', () => {
      writeHealthyExport();
      const log = jest.fn();

      const result = checkPagesDeploy({ distDir, log });

      expect(result.fileCount).toBe(REQUIRED_FILES.length);
      expect(log).toHaveBeenCalledTimes(1);
      expect(log.mock.calls[0][0]).toContain(`${REQUIRED_FILES.length} of ${MAX_FILE_COUNT} files`);
    });

    it('throws with the readiness message and every problem when a file is missing', () => {
      writeHealthyExport();
      fs.rmSync(path.join(distDir, '404.html'));

      let message = '';
      try {
        checkPagesDeploy({ distDir });
      } catch (error) {
        message = (error as Error).message;
      }

      expect(message.startsWith('dist is not ready for Cloudflare Pages')).toBe(true);
      expect(message).toContain('404.html is missing from the export');
    });

    it('throws when a file is over the per-file limit', () => {
      writeHealthyExport();
      const big = path.join(distDir, '_expo', 'big.js');
      fs.mkdirSync(path.dirname(big), { recursive: true });
      fs.closeSync(fs.openSync(big, 'w'));
      fs.truncateSync(big, MAX_FILE_BYTES + 1);

      expect(() => checkPagesDeploy({ distDir })).toThrow(/_expo\/big\.js is/);
    });
  });
});
