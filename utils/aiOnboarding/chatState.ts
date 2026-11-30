import type { ChatHistoryEntry } from '@/utils/coachAI';

export const MAX_STORED_MESSAGES = 80;

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  at: number;
  status?: 'unanswered';
};

export type AiOnboardingErrorKind =
  | 'offline'
  | 'invalidKey'
  | 'credits'
  | 'gatewayLimit'
  | 'timeout'
  | 'cancelled'
  | 'malformed'
  | 'hostedBudget'
  | 'hostedSubscription'
  | 'hostedUnavailable'
  | 'hostedBusy'
  | 'unavailable'
  | 'unknown';

export type ChatState = {
  messages: ChatMessage[];
  status: 'idle' | 'sending' | 'error';
  errorKind: AiOnboardingErrorKind | null;
};

export type ChatAction =
  | { type: 'hydrate'; messages: ChatMessage[] }
  | { type: 'send'; message: ChatMessage }
  | { type: 'reply'; message: ChatMessage }
  | { type: 'fail'; kind: AiOnboardingErrorKind }
  | { type: 'retry' }
  | { type: 'cancel' }
  | { type: 'reset' };

export const initialChatState: ChatState = { messages: [], status: 'idle', errorKind: null };

const lastIndexOfRole = (messages: ChatMessage[], role: ChatMessage['role']): number => {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === role) {
      return index;
    }
  }

  return -1;
};

const markLastUser = (messages: ChatMessage[], status: ChatMessage['status']): ChatMessage[] => {
  const index = lastIndexOfRole(messages, 'user');
  if (index < 0 || index !== messages.length - 1) {
    return messages;
  }

  return messages.map((message, at) => {
    if (at !== index) {
      return message;
    }

    const { status: _previous, ...rest } = message;
    return status ? { ...rest, status } : rest;
  });
};

const clearUnanswered = (messages: ChatMessage[]): ChatMessage[] =>
  messages.map(({ status: _status, ...rest }) => rest);

function capMessages(messages: ChatMessage[]): ChatMessage[] {
  return messages.length > MAX_STORED_MESSAGES ? messages.slice(-MAX_STORED_MESSAGES) : messages;
}

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case 'hydrate': {
      const messages = markLastUser(capMessages(action.messages), 'unanswered');
      const last = messages[messages.length - 1];
      return {
        messages,
        status: last?.status === 'unanswered' ? 'error' : 'idle',
        errorKind: null,
      };
    }

    case 'send':
      return {
        messages: capMessages([...clearUnanswered(state.messages), action.message]),
        status: 'sending',
        errorKind: null,
      };

    case 'reply':
      return {
        messages: capMessages([...clearUnanswered(state.messages), action.message]),
        status: 'idle',
        errorKind: null,
      };

    case 'fail':
      return {
        messages: markLastUser(state.messages, 'unanswered'),
        status: 'error',
        errorKind: action.kind,
      };

    case 'retry':
      return { ...state, status: 'sending', errorKind: null };

    case 'cancel': {
      const last = state.messages[state.messages.length - 1];
      const messages = last?.role === 'user' ? state.messages.slice(0, -1) : state.messages;
      return { messages, status: 'idle', errorKind: null };
    }

    case 'reset':
      return initialChatState;
  }
}

export function toHistory(messages: ChatMessage[]): ChatHistoryEntry[] {
  return messages.map((message) => ({
    role: message.role === 'user' ? 'user' : 'coach',
    content: message.text,
  }));
}
