/** @jest-environment node */
import type ChatMessage from '@/database/models/ChatMessage';
import { toGiftedMessage } from '@/hooks/useChatMessages';

jest.mock('@/hooks/chatIntentionRunners', () => ({}));
jest.mock('@/utils/nutritionAI', () => ({}));
jest.mock('@/services/AiService', () => ({ __esModule: true, default: {} }));

function record(sender: string, payload: unknown): ChatMessage {
  return {
    id: 'm1',
    sender,
    message: 'hi',
    createdAt: 1,
    payloadJson: JSON.stringify(payload),
  } as unknown as ChatMessage;
}

describe('toGiftedMessage coach context', () => {
  const payload = {
    type: 'coachContext',
    onDevice: false,
    sources: [{ kind: 'recentWorkouts', count: 4 }],
  };

  it('maps a coachContext payload on a coach message', () => {
    expect(toGiftedMessage(record('coach', payload)).contextReport).toEqual({
      onDevice: false,
      sources: [{ kind: 'recentWorkouts', count: 4 }],
    });
  });

  it('ignores a malformed payload and user messages', () => {
    expect(
      toGiftedMessage(record('coach', { type: 'coachContext', sources: 'x' })).contextReport
    ).toBeUndefined();
    expect(toGiftedMessage(record('user', payload)).contextReport).toBeUndefined();
  });
});
