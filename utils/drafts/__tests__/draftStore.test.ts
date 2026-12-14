import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';

import { removeDraftPhotos } from '@/utils/drafts/draftImages';
import {
  deleteDraft,
  readDraft,
  removeOrphanDraftPhotos,
  writeDraft,
} from '@/utils/drafts/draftStore';

jest.mock('@/database/encryptionHelpers', () => ({
  encryptOptionalString: jest.fn(async (value: string) => `sealed:${value}`),
  decryptOptionalString: jest.fn(async (value: string) => value.replace(/^sealed:/, '')),
}));
jest.mock('@/utils/drafts/draftImages', () => ({ removeDraftPhotos: jest.fn() }));

const schema = z.object({ name: z.string() });

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('draftStore', () => {
  it('keeps one encrypted record per kind', async () => {
    await writeDraft('food', { name: 'Oats' });
    await writeDraft('meal', { name: 'Porridge' });

    expect(await AsyncStorage.getItem('formDraft.food')).toMatch(/^sealed:/);
    expect(await readDraft('food', schema)).toEqual({ name: 'Oats' });
    expect(await readDraft('meal', schema)).toEqual({ name: 'Porridge' });
  });

  it('reads a record it cannot understand as no draft', async () => {
    await AsyncStorage.setItem('formDraft.food', 'sealed:not json');
    expect(await readDraft('food', schema)).toBeNull();

    await writeDraft('food', { name: 3 });
    expect(await readDraft('food', schema)).toBeNull();
  });

  it('does not let a write started earlier bring a deleted draft back', async () => {
    const write = writeDraft('food', { name: 'Oats' });
    const removal = deleteDraft('food');
    await Promise.all([write, removal]);

    expect(await readDraft('food', schema)).toBeNull();
  });

  it('removes only the photos no draft refers to any more', async () => {
    await writeDraft('cameraMeal', { name: 'Oats' });
    jest.mocked(removeDraftPhotos).mockClear();

    await removeOrphanDraftPhotos();

    expect(removeDraftPhotos).not.toHaveBeenCalledWith('cameraMeal');
    expect(removeDraftPhotos).toHaveBeenCalledWith('generatedMeal');
    expect(removeDraftPhotos).toHaveBeenCalledWith('mealEstimate');
  });
});
