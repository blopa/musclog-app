import * as DocumentPicker from 'expo-document-picker';

import { pickModelFiles } from '@/utils/pickModelFiles';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const mockPick = DocumentPicker.getDocumentAsync as jest.Mock;

beforeEach(() => jest.clearAllMocks());

describe('pickModelFiles', () => {
  it('returns null when the person cancels', async () => {
    mockPick.mockResolvedValue({ canceled: true, assets: null });

    await expect(pickModelFiles()).resolves.toBeNull();
  });

  it('maps every chosen file to its uri, name and size', async () => {
    mockPick.mockResolvedValue({
      canceled: false,
      assets: [
        { uri: 'file:///a.gguf', name: 'a.gguf', size: 700_000_000 },
        { uri: 'file:///b.gguf', name: 'b.gguf', size: 1234 },
      ],
    });

    await expect(pickModelFiles()).resolves.toEqual([
      { uri: 'file:///a.gguf', name: 'a.gguf', size: 700_000_000 },
      { uri: 'file:///b.gguf', name: 'b.gguf', size: 1234 },
    ]);
  });

  it('reports a file with no size as zero bytes', async () => {
    mockPick.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///x.gguf', name: 'x.gguf', size: undefined }],
    });

    await expect(pickModelFiles()).resolves.toEqual([
      { uri: 'file:///x.gguf', name: 'x.gguf', size: 0 },
    ]);
  });

  it('asks for several files without copying them into the cache', async () => {
    mockPick.mockResolvedValue({ canceled: true, assets: null });

    await pickModelFiles();

    expect(mockPick).toHaveBeenCalledWith({
      type: '*/*',
      multiple: true,
      copyToCacheDirectory: false,
    });
  });
});
