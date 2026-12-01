import * as DocumentPicker from 'expo-document-picker';

import type { PickedModelFile } from '@/utils/localModels/importMatch';

export async function pickModelFiles(): Promise<PickedModelFile[] | null> {
  // Not copied into the cache: a model can be hundreds of megabytes, and a copy would double the storage.
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    multiple: true,
    copyToCacheDirectory: false,
  });
  if (result.canceled) {
    return null;
  }

  return result.assets.map((asset) => ({
    uri: asset.uri,
    name: asset.name,
    size: asset.size ?? 0,
  }));
}
