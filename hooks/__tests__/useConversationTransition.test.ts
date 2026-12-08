import { conversationSlideDirection } from '@/hooks/useConversationTransition';

describe('conversationSlideDirection', () => {
  it('slides in from the start when there was no previous conversation', () => {
    expect(conversationSlideDirection(null, 'general')).toBe(0);
  });

  it('slides forward when moving to a later context', () => {
    expect(conversationSlideDirection('general', 'exercise')).toBe(1);
    expect(conversationSlideDirection('general', 'nutrition')).toBe(1);
  });

  it('slides back when moving to an earlier context', () => {
    expect(conversationSlideDirection('nutrition', 'general')).toBe(-1);
  });

  it('does not slide when the context is unchanged', () => {
    expect(conversationSlideDirection('exercise', 'exercise')).toBe(0);
  });

  it('does not slide for a context outside the known order', () => {
    expect(conversationSlideDirection('general', 'unknown')).toBe(0);
    expect(conversationSlideDirection('unknown', 'general')).toBe(0);
  });
});
