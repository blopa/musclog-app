import { cacheDirectory, downloadAsync } from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export type ShareImageResult = 'shared' | 'unavailable' | 'failed';

const isRemote = (uri: string) => /^https?:\/\//i.test(uri);

export async function shareImage(uri: string): Promise<ShareImageResult> {
  try {
    if (Platform.OS === 'web') {
      const anchor = document.createElement('a');
      anchor.href = uri;
      anchor.download = 'musclog-photo.jpg';
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      return 'shared';
    }

    if (!(await Sharing.isAvailableAsync())) {
      return 'unavailable';
    }

    let localUri = uri;
    if (isRemote(uri)) {
      if (!cacheDirectory) {
        return 'failed';
      }

      const downloaded = await downloadAsync(
        uri,
        `${cacheDirectory}musclog-photo-${Date.now()}.jpg`
      );
      localUri = downloaded.uri;
    }

    await Sharing.shareAsync(localUri, { mimeType: 'image/jpeg' });
    return 'shared';
  } catch (error) {
    console.warn('[shareImage] failed:', error);
    return 'failed';
  }
}
