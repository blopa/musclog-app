import { Q, type Query } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import Note from '@/database/models/Note';

export class NoteService {
  static notesQuery(limit: number): Query<Note> {
    return database
      .get<Note>('notes')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('created_at', Q.desc), Q.take(limit));
  }

  static async createNote(data: { title?: string; body: string }): Promise<Note> {
    const now = Date.now();

    return database.write(async () =>
      database.get<Note>('notes').create((record) => {
        record.title = data.title?.trim() || undefined;
        record.body = data.body.trim();
        record.createdAt = now;
        record.updatedAt = now;
      })
    );
  }

  static async updateNote(
    id: string,
    data: { title?: null | string; body?: string }
  ): Promise<Note> {
    const note = await database.get<Note>('notes').find(id);
    await note.updateNote(data);
    return note;
  }

  static async deleteNote(id: string): Promise<void> {
    const note = await database.get<Note>('notes').find(id);
    await note.markAsDeleted();
  }

  static async restoreNote(id: string): Promise<void> {
    const note = await database.get<Note>('notes').find(id);
    await note.restoreDeleted();
  }

  static async duplicateNote(id: string): Promise<Note> {
    return database.write(async () => {
      const original = await database.get<Note>('notes').find(id);

      if (original.deletedAt != null) {
        throw new Error('Cannot duplicate a deleted note');
      }

      const now = Date.now();

      return database.get<Note>('notes').create((record) => {
        record.title = original.title;
        record.body = original.body;
        record.createdAt = now;
        record.updatedAt = now;
      });
    });
  }
}
