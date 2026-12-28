import {
  CLAUDE_MODELS,
  DEFAULT_CLAUDE_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  GEMINI_MODELS,
  OPENAI_MODELS,
} from '@/constants/ai';
import { AI_MODEL_LIST_MAX_CHARS } from '@/utils/aiModelList';

describe('aiModelList', () => {
  let aiModelList: typeof import('@/utils/aiModelList');

  beforeEach(() => {
    jest.resetModules();
    aiModelList = require('@/utils/aiModelList');
  });

  const bundled = () => aiModelList.BUNDLED_AI_MODEL_LIST;

  function listWith(
    revision: number,
    overrides: Partial<
      Record<'gemini' | 'openai' | 'claude', { default: string; models: string[] }>
    > = {}
  ) {
    return { ...bundled(), revision, ...overrides };
  }

  describe('parseAiModelList', () => {
    it('accepts the bundled list serialised to JSON', () => {
      const parsed = aiModelList.parseAiModelList(JSON.stringify(bundled()));
      expect(parsed).toEqual(bundled());
    });

    it('ignores keys it does not know', () => {
      const text = JSON.stringify({ ...bundled(), extra: 'value' });
      expect(aiModelList.parseAiModelList(text)).toEqual(bundled());
    });

    it('returns null for invalid JSON', () => {
      expect(aiModelList.parseAiModelList('not json')).toBeNull();
    });

    it('returns null when a provider is missing', () => {
      const { claude: _claude, ...withoutClaude } = bundled();
      expect(aiModelList.parseAiModelList(JSON.stringify(withoutClaude))).toBeNull();
    });

    it('returns null when the default is not one of the provider models', () => {
      const text = JSON.stringify(
        listWith(2_026_122_702, { gemini: { default: 'gemini-9-x', models: ['gemini-4-neon'] } })
      );
      expect(aiModelList.parseAiModelList(text)).toBeNull();
    });

    it('returns null when a model is listed twice', () => {
      const text = JSON.stringify(
        listWith(2_026_122_702, {
          openai: { default: 'gpt-6-luna', models: ['gpt-6-luna', 'gpt-6-luna'] },
        })
      );
      expect(aiModelList.parseAiModelList(text)).toBeNull();
    });

    it.each([
      ['a slash', 'gpt-6/luna'],
      ['a space', 'gpt 6 luna'],
      ['uppercase letters', 'GPT-6-LUNA'],
      ['a URL', 'https://musclog.app/model'],
    ])('returns null for a model name with %s', (_label, name) => {
      const text = JSON.stringify(
        listWith(2_026_122_702, { openai: { default: name, models: [name] } })
      );
      expect(aiModelList.parseAiModelList(text)).toBeNull();
    });

    it('returns null for text longer than the limit', () => {
      const padded = JSON.stringify({
        ...bundled(),
        pad: 'x'.repeat(AI_MODEL_LIST_MAX_CHARS),
      });
      expect(padded.length).toBeGreaterThan(AI_MODEL_LIST_MAX_CHARS);
      expect(aiModelList.parseAiModelList(padded)).toBeNull();
    });
  });

  describe('applyDownloadedAiModelList', () => {
    it('replaces the bundled list with a higher revision and notifies subscribers', () => {
      const listener = jest.fn();
      aiModelList.subscribeAiModelList(listener);
      const downloaded = listWith(bundled().revision + 1);

      aiModelList.applyDownloadedAiModelList(downloaded);

      expect(aiModelList.getAiModelList()).toEqual(downloaded);
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('keeps the bundled list for an equal revision', () => {
      const listener = jest.fn();
      aiModelList.subscribeAiModelList(listener);

      aiModelList.applyDownloadedAiModelList(listWith(bundled().revision));

      expect(aiModelList.getAiModelList()).toBe(bundled());
      expect(listener).not.toHaveBeenCalled();
    });

    it('keeps the bundled list for a lower revision', () => {
      aiModelList.applyDownloadedAiModelList(listWith(bundled().revision - 1));

      expect(aiModelList.getAiModelList()).toBe(bundled());
    });

    it('restores the bundled list when given null', () => {
      const listener = jest.fn();
      aiModelList.applyDownloadedAiModelList(listWith(bundled().revision + 1));
      aiModelList.subscribeAiModelList(listener);

      aiModelList.applyDownloadedAiModelList(null);

      expect(aiModelList.getAiModelList()).toBe(bundled());
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('makes resolveAiModel accept only models the downloaded list has', () => {
      aiModelList.applyDownloadedAiModelList(
        listWith(bundled().revision + 1, {
          openai: { default: 'gpt-7-x', models: ['gpt-7-x'] },
        })
      );

      expect(aiModelList.resolveAiModel('openai', 'gpt-7-x')).toBe('gpt-7-x');
      expect(aiModelList.resolveAiModel('openai', 'gpt-6-luna')).toBe('gpt-7-x');
      expect(aiModelList.resolveAiModel('openai', undefined)).toBe('gpt-7-x');
      expect(aiModelList.resolveAiModel('gemini', 'gemini-9-x')).toBe(bundled().gemini.default);
    });
  });

  describe('resolveAiModel', () => {
    it.each([
      ['gemini', GEMINI_MODELS, DEFAULT_GEMINI_MODEL],
      ['openai', OPENAI_MODELS, DEFAULT_OPENAI_MODEL],
      ['claude', CLAUDE_MODELS, DEFAULT_CLAUDE_MODEL],
    ] as const)(
      'keeps every listed %s model and falls back for unknown values',
      (provider, entries, fallback) => {
        const listed = Object.values(entries).map((entry) => entry.value);
        expect(listed).toContain(fallback);

        for (const value of listed) {
          expect(aiModelList.resolveAiModel(provider, value)).toBe(value);
        }

        for (const stored of [undefined, null, '', '   ', 'unknown-model', 'gpt-4o']) {
          expect(aiModelList.resolveAiModel(provider, stored)).toBe(fallback);
        }
      }
    );
  });
});
