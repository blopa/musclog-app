import { PROMPT_LANGUAGES } from '@/constants/promptLanguages';
import { setPromptLanguage } from '@/utils/promptLanguage';

import {
  describePause,
  formatLocalDateTime,
  historyText,
  LONG_PAUSE_MS,
  OLD_TURN_MAX_CHARS,
  shortenForHistory,
  stripLeadingTimeTags,
  streamableReplyText,
  tagTurnsWithTime,
  timeTag,
  VERBATIM_TURNS,
} from '../coachHistory';

const NOW = new Date(2026, 10, 22, 14, 5).getTime();
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe('formatLocalDateTime / timeTag', () => {
  it('uses one local date format with the weekday', () => {
    expect(formatLocalDateTime(NOW)).toBe('2026-11-22 Sun 14:05');
    expect(timeTag(NOW)).toBe('[2026-11-22 Sun 14:05]');
  });

  it('says how long the pause was only when it was long', () => {
    expect(timeTag(NOW, NOW - 2 * HOUR)).toBe('[2026-11-22 Sun 14:05]');
    expect(timeTag(NOW, NOW - LONG_PAUSE_MS)).toContain('since the last message');
    expect(timeTag(NOW, NOW - 21 * DAY)).toBe(
      '[2026-11-22 Sun 14:05 · 3 weeks since the last message]'
    );
  });
});

describe('describePause', () => {
  it.each([
    [HOUR, '1 hour'],
    [30 * HOUR, '30 hours'],
    [3 * DAY, '3 days'],
    [21 * DAY, '3 weeks'],
    [90 * DAY, '3 months'],
  ])('%d ms -> %s', (ms, expected) => {
    expect(describePause(ms)).toBe(expected);
  });
});

describe('shortenForHistory', () => {
  it('leaves short text alone and flattens whitespace', () => {
    expect(shortenForHistory('a\n\n b  c')).toBe('a b c');
  });

  it('cuts at a sentence when one is near the end, else at a word', () => {
    const sentence = `${'Word '.repeat(40)}done. ${'More '.repeat(40)}`;
    const cut = shortenForHistory(sentence, 250);
    expect(cut.endsWith('done.')).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(250);

    const noPunctuation = shortenForHistory('lorem '.repeat(100), 100);
    expect(noPunctuation.endsWith('…')).toBe(true);
    expect(noPunctuation.length).toBeLessThanOrEqual(101);
  });
});

describe('historyText', () => {
  const long = 'This is a long coach reply. '.repeat(30);

  it('returns recent turns word for word', () => {
    expect(historyText(long, 'summary', 0)).toBe(long);
    expect(historyText(long, 'summary', VERBATIM_TURNS - 1)).toBe(long);
  });

  it('uses the stored summary of an older turn, else shortens it locally', () => {
    expect(historyText(long, 'old summary', VERBATIM_TURNS)).toBe('old summary');
    expect(historyText(long, null, VERBATIM_TURNS).length).toBeLessThanOrEqual(OLD_TURN_MAX_CHARS);
    expect(historyText(long, '  ', VERBATIM_TURNS).length).toBeLessThanOrEqual(OLD_TURN_MAX_CHARS);
  });
});

describe('tagTurnsWithTime', () => {
  it('tags user turns and the new message, never coach turns', () => {
    const history = [
      { role: 'user' as const, content: 'hi', at: NOW - 30 * DAY },
      { role: 'coach' as const, content: 'hello', at: NOW - 30 * DAY + 1000 },
    ];

    const out = tagTurnsWithTime(history, 'back again', NOW);

    expect(out.history[0].content).toMatch(/^\[\d{4}-\d{2}-\d{2} \w{3} \d{2}:\d{2}\] hi$/);
    expect(out.history[1].content).toBe('hello');
    expect(out.userMessage).toContain('4 weeks since the last message');
    expect(out.userMessage.endsWith('back again')).toBe(true);
  });

  it('does not mutate the input and skips turns with no timestamp', () => {
    const history = [{ role: 'user' as const, content: 'hi' }];

    const out = tagTurnsWithTime(history, 'x', NOW);

    expect(history[0].content).toBe('hi');
    expect(out.history[0].content).toBe('hi');
    expect(out.userMessage).toBe('[2026-11-22 Sun 14:05] x');
  });
});

describe('stripLeadingTimeTags', () => {
  it.each(PROMPT_LANGUAGES)('strips a tag written with %s weekday names', (language) => {
    setPromptLanguage(language);
    const tag = timeTag(NOW, NOW - 21 * DAY);

    expect(stripLeadingTimeTags(`${tag} Hi`)).toBe('Hi');
    expect(streamableReplyText(tag.slice(0, -1))).toBe('');
    setPromptLanguage('en-US');
  });

  it('removes the tag the app puts on user turns when a reply starts with it', () => {
    expect(stripLeadingTimeTags('[2026-12-05 Sat 00:58] The numbers show it.')).toBe(
      'The numbers show it.'
    );
    expect(
      stripLeadingTimeTags('[2026-12-05 Sat 00:58 · 3 days since the last message]\nWelcome back!')
    ).toBe('Welcome back!');
  });

  it('removes a tag the model wrote slightly differently, and several in a row', () => {
    expect(stripLeadingTimeTags('  [2026-12-05 00:58]  Hi')).toBe('Hi');
    expect(stripLeadingTimeTags('[2026-12-05 Sat 00:58] [2026-12-05 Sat 00:59] Hi')).toBe('Hi');
  });

  it('leaves a reply alone when it does not start with a tag', () => {
    const replies = [
      'Your bench went up [2026-12-03 Thu 18:00] last week.',
      '[Open in Musclog](https://musclog.app/open#workout=x)',
      '[Note] eat more protein',
      '',
    ];
    for (const reply of replies) {
      expect(stripLeadingTimeTags(reply)).toBe(reply);
    }
  });
});

describe('streamableReplyText', () => {
  it('shows nothing while a tag is still being written, then the text after it', () => {
    const full = '[2026-12-05 Sat 00:58] The numbers';
    const shown = Array.from({ length: full.length }, (_, i) =>
      streamableReplyText(full.slice(0, i + 1))
    );

    expect(shown.slice(0, 22).every((text) => text === '')).toBe(true);
    expect(shown.at(-1)).toBe('The numbers');
    for (const text of shown) {
      expect('The numbers'.startsWith(text)).toBe(true);
    }
  });

  it('shows a reply that only starts like a tag once it is clearly something else', () => {
    expect(streamableReplyText('[Open in')).toBe('');
    expect(streamableReplyText('[Open in Musclog](')).toBe('[Open in Musclog](');
    expect(streamableReplyText('[Übung')).toBe('[Übung');
    expect(streamableReplyText('Great work')).toBe('Great work');
  });
});
