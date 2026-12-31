import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { WEBSITE_LOCALES } from '@/components/website/localeRoutes';
import {
  PROGRAM_PDF_DIRECTORY,
  PROGRAM_PDF_SIZES,
  PROGRAM_PDF_SLUGS,
  PROGRAM_SLUGS,
  programPdfFile,
  programPdfPath,
} from '@/components/website/programRoutes';
import { getProgram } from '@/components/website/programs/programsModel';

const generator = require('../generate-program-pdfs.js');

const { loadProgramSheet, programPdfCopy, writeProgramPdfs } = generator;

const PAGE_PATTERN = /\/Type \/Page(?!s)/g;

describe('generate-program-pdfs', () => {
  describe('registry', () => {
    it('only offers PDFs for programs that exist', () => {
      for (const slug of PROGRAM_PDF_SLUGS) {
        expect(PROGRAM_SLUGS).toContain(slug);
      }
    });

    it('names a PDF by program, locale prefix and paper size', () => {
      expect(programPdfFile('push-pull-legs', 'pt-br', 'a4')).toBe(
        'musclog-push-pull-legs-pt-br-a4.pdf'
      );
    });

    it('places a PDF path under the download directory', () => {
      expect(programPdfPath('push-pull-legs', 'en', 'letter')).toBe(
        `${PROGRAM_PDF_DIRECTORY}/musclog-push-pull-legs-en-letter.pdf`
      );
      expect(PROGRAM_PDF_DIRECTORY.startsWith('/')).toBe(true);
    });

    it.each(['../x', 'a/../b', 'Push Pull'])('refuses the unsafe program slug %s', (slug) => {
      expect(() => programPdfFile(slug, 'en', 'a4')).toThrow();
    });

    it.each(['EN', 'en/x', 'english'])('refuses the unsafe locale prefix %s', (prefix) => {
      expect(() => programPdfFile('push-pull-legs', prefix, 'a4')).toThrow();
    });

    it('refuses a paper size the build does not draw', () => {
      expect(() => programPdfFile('push-pull-legs', 'en', 'a3')).toThrow();
    });
  });

  describe('full set', () => {
    let dir: string;
    let written: string[];

    beforeAll(async () => {
      dir = mkdtempSync(join(tmpdir(), 'musclog-program-pdf-'));
      written = await writeProgramPdfs(dir);
    }, 60000);

    afterAll(() => rmSync(dir, { recursive: true, force: true }));

    it('returns exactly the files the program pages link to', () => {
      const expected = new Set<string>();
      for (const slug of PROGRAM_PDF_SLUGS) {
        for (const locale of WEBSITE_LOCALES) {
          for (const size of PROGRAM_PDF_SIZES) {
            const prefix = locale.prefix === 'zh-cn' ? 'en' : locale.prefix;
            const file = programPdfFile(slug, prefix, size);
            expect(programPdfPath(slug, locale.prefix, size)).toBe(
              `${PROGRAM_PDF_DIRECTORY}/${file}`
            );
            expected.add(file);
          }
        }
      }
      expect([...written].sort()).toEqual([...expected].sort());
    });

    it('writes every file as a real PDF of more than 5000 bytes', () => {
      for (const file of written) {
        const bytes = readFileSync(join(dir, file));
        expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
        expect(bytes.length).toBeGreaterThan(5000);
      }
    });

    it('draws one page per training day for the English A4 sheet', () => {
      const days = loadProgramSheet('push-pull-legs', 'en-US').days.length;
      const bytes = readFileSync(join(dir, programPdfFile('push-pull-legs', 'en', 'a4'))).toString(
        'latin1'
      );
      expect(bytes.match(PAGE_PATTERN)).toHaveLength(days);
    });

    it('sets the A4 and US Letter page sizes', () => {
      const a4 = readFileSync(join(dir, programPdfFile('push-pull-legs', 'en', 'a4'))).toString(
        'latin1'
      );
      const letter = readFileSync(
        join(dir, programPdfFile('push-pull-legs', 'en', 'letter'))
      ).toString('latin1');
      expect(a4).toContain('[0 0 595.28 841.89]');
      expect(letter).toContain('[0 0 612 792]');
    });
  });

  describe('stale output', () => {
    let dir: string;

    beforeAll(() => {
      dir = mkdtempSync(join(tmpdir(), 'musclog-program-pdf-stale-'));
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'musclog-old-program-en-a4.pdf'), 'stale');
      writeFileSync(join(dir, 'notes.txt'), 'keep me');
    });

    afterAll(() => rmSync(dir, { recursive: true, force: true }));

    it('removes stray musclog PDFs and keeps unrelated files', async () => {
      await writeProgramPdfs(dir);
      expect(existsSync(join(dir, 'musclog-old-program-en-a4.pdf'))).toBe(false);
      expect(existsSync(join(dir, 'notes.txt'))).toBe(true);
      expect(existsSync(join(dir, programPdfFile('push-pull-legs', 'en', 'a4')))).toBe(true);
    }, 60000);
  });

  describe('parity with the program page model', () => {
    it.each(WEBSITE_LOCALES.map((locale: { language: string }) => locale.language))(
      'matches programsModel in %s',
      (language: string) => {
        for (const slug of PROGRAM_PDF_SLUGS) {
          const sheet = loadProgramSheet(slug, language);
          const program = getProgram(slug, language);
          expect(program).not.toBeNull();
          if (!program) {
            continue;
          }

          expect(sheet.title).toBe(program.title);
          expect(sheet.days).toHaveLength(program.days.length);
          sheet.days.forEach((day: { name: string | null; exercises: object[] }, index: number) => {
            const modelDay = program.days[index];
            expect(day.name).toBe(modelDay.name);
            expect(day.exercises).toHaveLength(modelDay.exercises.length);
            day.exercises.forEach((exercise: object, exerciseIndex: number) => {
              expect(exercise).toMatchObject({
                name: modelDay.exercises[exerciseIndex].name,
                sets: modelDay.exercises[exerciseIndex].sets,
                reps: modelDay.exercises[exerciseIndex].reps,
                ...(modelDay.exercises[exerciseIndex].minReps === undefined
                  ? {}
                  : { minReps: modelDay.exercises[exerciseIndex].minReps }),
                ...(modelDay.exercises[exerciseIndex].restSeconds === undefined
                  ? {}
                  : { restSeconds: modelDay.exercises[exerciseIndex].restSeconds }),
                ...(modelDay.exercises[exerciseIndex].notes === undefined
                  ? {}
                  : { notes: modelDay.exercises[exerciseIndex].notes }),
                ...(modelDay.exercises[exerciseIndex].supersetGroup === undefined
                  ? {}
                  : { supersetGroup: modelDay.exercises[exerciseIndex].supersetGroup }),
              });
            });
          });
        }
      }
    );
  });

  describe('copy', () => {
    it.each(WEBSITE_LOCALES.map((locale: { language: string }) => locale.language))(
      'has the PDF strings in %s',
      (language: string) => {
        const copy = programPdfCopy(language);
        for (const key of ['pdfTitle', 'pdfBody', 'pdfDownload', 'pdfWeight']) {
          expect(typeof copy[key]).toBe('string');
          expect(copy[key].trim().length).toBeGreaterThan(0);
        }
        expect(copy.pdfDownload).toContain('{{size}}');
        expect(Array.isArray(copy.how)).toBe(true);
        expect(copy.how.length).toBeGreaterThan(0);
      }
    );
  });
});
