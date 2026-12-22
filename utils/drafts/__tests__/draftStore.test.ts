import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';

import { removeDraftPhotos, snapshotDraftPhotos } from '@/utils/drafts/draftImages';
import {
  deleteDraft,
  readDraft,
  readDraftEntry,
  draftLifetimeMs,
  removeOrphanDraftPhotos,
  writeDraft,
} from '@/utils/drafts/draftStore';

jest.mock('@/database/encryptionHelpers', () => ({
  encryptOptionalString: jest.fn(async (value: string) => `sealed:${value}`),
  decryptOptionalString: jest.fn(async (value: string) => value.replace(/^sealed:/, '')),
}));
jest.mock('@/utils/drafts/draftImages', () => ({
  removeDraftPhotos: jest.fn(),
  snapshotDraftPhotos: jest.fn(() => []),
  releaseDraftPhotos: jest.fn(),
}));

const schema = z.object({ name: z.string() });

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('draftStore', () => {
  it('expires drafts by kind and removes expired photos during cleanup', async () => {
    const now = 1_700_000_000_000;
    jest.spyOn(Date, 'now').mockReturnValue(now);
    await writeDraft('cameraMeal', { name: 'Oats' });
    await writeDraft('food', { name: 'Oats' });
    jest.mocked(Date.now).mockReturnValue(now + draftLifetimeMs('cameraMeal'));
    await removeOrphanDraftPhotos();
    expect(await readDraft('cameraMeal', schema)).toBeNull();
    expect(await readDraft('food', schema)).toEqual({ name: 'Oats' });
    expect(removeDraftPhotos).toHaveBeenCalledWith('cameraMeal', expect.any(Array));
    jest.restoreAllMocks();
  });

  it('migrates legacy drafts with a timestamp on first encounter', async () => {
    await AsyncStorage.setItem(
      'formDraft.food',
      'sealed:' + JSON.stringify({ v: 1, data: { name: 'Oats' } })
    );
    const now = 1_700_000_000_000;
    jest.spyOn(Date, 'now').mockReturnValue(now);
    expect(await readDraftEntry('food', schema)).toEqual({ data: { name: 'Oats' }, savedAt: now });
    jest.mocked(Date.now).mockReturnValue(now + draftLifetimeMs('food'));
    expect(await readDraft('food', schema)).toBeNull();
    jest.restoreAllMocks();
  });

  it('cleans a snapshot while keeping images referenced by the current draft', async () => {
    jest
      .mocked(snapshotDraftPhotos)
      .mockReturnValue(['drafts/cameraMeal/old.jpg', 'drafts/cameraMeal/current.jpg']);
    await writeDraft('cameraMeal', { name: 'Oats', image: 'drafts/cameraMeal/current.jpg' });
    await removeOrphanDraftPhotos();
    expect(removeDraftPhotos).toHaveBeenCalledWith(
      'cameraMeal',
      ['drafts/cameraMeal/old.jpg', 'drafts/cameraMeal/current.jpg'],
      { name: 'Oats', image: 'drafts/cameraMeal/current.jpg' }
    );
  });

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

    expect(removeDraftPhotos).toHaveBeenCalledWith('cameraMeal', expect.any(Array), {
      name: 'Oats',
    });
    expect(removeDraftPhotos).toHaveBeenCalledWith('generatedMeal', expect.any(Array), undefined);
    expect(removeDraftPhotos).toHaveBeenCalledWith('mealEstimate', expect.any(Array), undefined);
  });
});
