import { Q } from '@nozbe/watermelondb';

import { COACH_WELCOME_PAYLOAD_JSON } from '@/constants/coachWelcome';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import ChatMessage, {
  type ChatMessageContext,
  type ChatMessageType,
  type ChatSender,
} from '@/database/models/ChatMessage';

function isWelcomeMessage(record: ChatMessage, legacyTexts: ReadonlySet<string>): boolean {
  if (record.payloadJson) {
    try {
      const payload: { type?: unknown } = JSON.parse(record.payloadJson);
      return payload.type === 'welcome';
    } catch {
      return false;
    }
  }

  return legacyTexts.has(record.message);
}

export class ChatService {
  static async saveMessage(params: {
    sender: ChatSender;
    message: string;
    context: ChatMessageContext;
    messageType?: ChatMessageType;
    payloadJson?: string;
    summarizedMessage?: string;
  }): Promise<ChatMessage> {
    const now = Date.now();
    return await database.write(async () => {
      return await database.get<ChatMessage>('chat_messages').create((record) => {
        record.sender = params.sender;
        record.message = params.message;
        record.messageType = params.messageType ?? 'text';
        record.context = params.context;
        record.payloadJson = params.payloadJson;
        record.summarizedMessage = params.summarizedMessage;
        record.createdAt = now;
        record.updatedAt = now;
      });
    });
  }

  static async getMessagesByContext(
    context: ChatMessageContext,
    limit?: number,
    offset?: number
  ): Promise<ChatMessage[]> {
    let query = database
      .get<ChatMessage>('chat_messages')
      .query(
        Q.where('context', context),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('created_at', Q.desc)
      );

    if (limit !== undefined) {
      if (offset && offset > 0) {
        query = query.extend(Q.skip(offset), Q.take(limit));
      } else {
        query = query.extend(Q.take(limit));
      }
    }

    return await query.fetch();
  }

  static async updateMessageSummary(record: ChatMessage, summarizedMessage: string): Promise<void> {
    await database.write(async () => {
      await record.update((r) => {
        r.summarizedMessage = summarizedMessage;
        r.updatedAt = Date.now();
      });
    });
  }

  static async updateMessage(recordId: string, message: string): Promise<void> {
    const record = await database.get<ChatMessage>('chat_messages').find(recordId);
    await database.write(async () => {
      await record.update((r) => {
        r.message = message;
        r.updatedAt = Date.now();
      });
    });
  }

  static async updateMessagePayload(messageId: string, payloadJson: string): Promise<void> {
    const record = await database.get<ChatMessage>('chat_messages').find(messageId);
    await database.write(async () => {
      await record.update((r) => {
        r.payloadJson = payloadJson;
        r.updatedAt = Date.now();
      });
    });
  }

  static async deleteMessage(recordId: string): Promise<void> {
    const record = await database.get<ChatMessage>('chat_messages').find(recordId);
    await database.write(async () => {
      await record.update((r) => {
        r.deletedAt = Date.now();
        r.updatedAt = Date.now();
      });
    });
  }

  static async getAllMessages(limit: number, offset: number): Promise<ChatMessage[]> {
    return await database
      .get<ChatMessage>('chat_messages')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('created_at', Q.desc),
        Q.skip(offset),
        Q.take(limit)
      )
      .fetch();
  }

  static async rewriteUntouchedWelcomeMessages(
    textsByContext: Record<ChatMessageContext, string>,
    legacyTexts: ReadonlySet<string>
  ): Promise<void> {
    const contexts = Object.keys(textsByContext) as ChatMessageContext[];

    await database.write(async () => {
      const now = Date.now();
      const messages = database.get<ChatMessage>('chat_messages');

      const loneMessages = await Promise.all(
        contexts.map(async (context) => {
          const live = messages.query(
            Q.where('context', context),
            Q.where('deleted_at', Q.eq(null))
          );

          return (await live.fetchCount()) === 1 ? (await live.fetch())[0] : undefined;
        })
      );

      const rewrites = contexts.flatMap((context, index) => {
        const only = loneMessages[index];
        const text = textsByContext[context];
        const isStale =
          only !== undefined &&
          only.sender === 'coach' &&
          isWelcomeMessage(only, legacyTexts) &&
          (only.message !== text || only.payloadJson !== COACH_WELCOME_PAYLOAD_JSON);

        return isStale ? [{ record: only, text }] : [];
      });

      await commitPrepared(
        database,
        rewrites.map(({ record }) => record),
        () =>
          rewrites.map(({ record, text }) =>
            record.prepareUpdate((draft) => {
              draft.message = text;
              draft.payloadJson = COACH_WELCOME_PAYLOAD_JSON;
              draft.updatedAt = now;
            })
          )
      );
    });
  }

  static async deleteMessagesByContext(context: ChatMessageContext): Promise<void> {
    const messages = await database
      .get<ChatMessage>('chat_messages')
      .query(Q.where('context', context), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    await database.write(async () => {
      const now = Date.now();
      await Promise.all(
        messages.map((msg) =>
          msg.update((record) => {
            record.deletedAt = now;
            record.updatedAt = now;
          })
        )
      );
    });
  }
}
