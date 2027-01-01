import { localTextReaderStores } from '@/services/localModels/modelStore';

import { textReader } from '../textReader.ios';

jest.mock('@/services/localModels/modelStore', () => ({
  localTextReaderStores: {
    large: {
      getSnapshot: jest.fn(),
      subscribe: jest.fn(() => () => undefined),
      refresh: jest.fn(async () => undefined),
    },
    small: {
      getSnapshot: jest.fn(() => ({ state: { kind: 'notInstalled' }, updateAvailable: false })),
      subscribe: jest.fn(() => () => undefined),
      refresh: jest.fn(async () => undefined),
    },
  },
}));

const store = localTextReaderStores.large as unknown as {
  getSnapshot: jest.Mock;
  refresh: jest.Mock;
};

function snapshotWith(kind: string, updateAvailable = false) {
  return {
    supported: true,
    state: { kind },
    selection: { withProjector: false },
    updateAvailable,
    projectorInstalled: false,
  };
}

describe('textReader on iOS', () => {
  it('is ready when the downloaded reader is installed', () => {
    store.getSnapshot.mockReturnValue(snapshotWith('ready'));

    expect(textReader.getSnapshot()).toBe(true);
    expect(textReader.hasDownloadedReader()).toBe(true);
  });

  it('stays ready while an update to the reader is available', () => {
    store.getSnapshot.mockReturnValue(snapshotWith('notInstalled', true));

    expect(textReader.getSnapshot()).toBe(true);
  });

  it.each(['notInstalled', 'downloading', 'paused', 'verifying', 'installing'])(
    'is not ready while the reader is %s',
    (kind) => {
      store.getSnapshot.mockReturnValue(snapshotWith(kind));

      expect(textReader.getSnapshot()).toBe(false);
    }
  );

  it('refreshes the reader store when asked', async () => {
    await textReader.refresh();

    expect(store.refresh).toHaveBeenCalledTimes(1);
  });
});
