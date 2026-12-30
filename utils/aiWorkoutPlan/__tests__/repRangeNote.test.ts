import i18n, { AVAILABLE_LANGUAGES } from '@/lang/lang';

import { joinRepRangeNote, splitRepRangeNote } from '../repRangeNote';

describe('rep range note', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en-US');
  });

  it.each(AVAILABLE_LANGUAGES)('is read back after being written in %s', async (language) => {
    await i18n.changeLanguage(language);
    const written = joinRepRangeNote(12, 8, 'Pause');
    await i18n.changeLanguage('en-US');

    expect(splitRepRangeNote(12, written)).toEqual({ minReps: 8, note: 'Pause' });
  });

  it('writes the range in the app language', async () => {
    await i18n.changeLanguage('es-ES');

    expect(joinRepRangeNote(12, 8, undefined)).toBe('Objetivo: 8–12 repeticiones');
  });

  it('reads the note saved before it was translated', () => {
    expect(splitRepRangeNote(12, 'Target 8–12 reps')).toEqual({ minReps: 8, note: undefined });
  });

  it('leaves a note of the person alone', () => {
    expect(splitRepRangeNote(12, 'Tempo 3–1')).toEqual({ note: 'Tempo 3–1' });
  });
});
