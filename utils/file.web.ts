import type { OpenCropperOptions } from '@bsky.app/expo-image-crop-tool';
import Quagga, { QuaggaJSCodeReader } from '@ericblade/quagga2';

import { dumpDatabase } from '@/database/exportDb';
import { restoreDatabase } from '@/database/importDb';
import { getWebBackupContent } from '@/database/preMigrationBackup';

import { timestampSlug } from './timestampSlug';

export { toFileUri } from './fileUri';

type ExportDatabaseOptions = {
  includeDeletedRecords?: boolean;
};

function getExportFileName(): string {
  return `${timestampSlug()}-musclog-export.json`;
}

export async function downloadFile(uri: string, fileName?: string): Promise<void> {
  if (uri.startsWith('web-backup://')) {
    const { getWebBackupContent, getStoredBackups } = await import('@/database/preMigrationBackup');
    const hash = uri.replace('web-backup://', '');
    const stored = await getWebBackupContent(hash);
    if (!stored) {
      throw new Error(`[WebBackup] Backup not found: ${hash}`);
    }

    const { decryptCyclePayloadsInDump } = await import('@/database/exportDbCore');
    const content = await decryptCyclePayloadsInDump(stored);

    const backups = await getStoredBackups();
    const meta = backups.find((b) => b.uri === uri);
    const ts = meta ? timestampSlug(new Date(meta.createdAt)) : hash;
    const versionStr =
      meta?.fromVersion != null && meta?.toVersion != null
        ? `-v${meta.fromVersion}-to-v${meta.toVersion}`
        : '';
    let reason = 'pre-migration';
    if (meta?.reason === 'exercise-catalogue') {
      reason = 'pre-exercise-catalogue';
    } else if (meta?.reason === 'cycle-encryption') {
      reason = 'pre-cycle-encryption';
    } else if (meta?.reason === 'pre-restore') {
      reason = 'pre-restore';
    }

    const resolvedFileName =
      fileName && fileName !== hash ? fileName : `${ts}-${reason}${versionStr}.json`;

    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = resolvedFileName;
    a.click();
    URL.revokeObjectURL(url);

    return;
  }

  const a = document.createElement('a');
  a.href = uri;
  if (fileName) {
    a.download = fileName;
  }

  a.click();
}

export async function shareTextFile(
  fileName: string,
  content: string,
  mimeType: string
): Promise<void> {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  await downloadFile(url, fileName);
  URL.revokeObjectURL(url);
}

export async function exportDatabase(
  encryptionPhrase?: string,
  options: ExportDatabaseOptions = {}
): Promise<void> {
  const dbDump = await dumpDatabase(encryptionPhrase, options);
  const fileName = getExportFileName();
  const blob = new Blob([dbDump], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  await downloadFile(url, fileName);
  URL.revokeObjectURL(url);
}

export async function importDatabase(decryptionPhrase?: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = async (event: Event) => {
      const file = (event.target as HTMLInputElement).files?.[0];
      if (!file) {
        resolve(false);
        return;
      }

      try {
        const dbDump = await new Promise<string>((res, rej) => {
          const reader = new FileReader();
          reader.onload = () => res(String(reader.result ?? ''));
          reader.onerror = () => rej(reader.error);
          reader.readAsText(file);
        });

        await new Promise((resolve) => setTimeout(resolve, 50));
        await restoreDatabase(dbDump, decryptionPhrase);
        await new Promise((resolve) => setTimeout(resolve, 50));
        resolve(true);
      } catch (error) {
        reject(error);
      }
    };

    // Browsers fire `cancel` instead of `change` when the dialog is dismissed.
    input.oncancel = () => resolve(false);

    input.click();
  });
}

export async function resizeImage(
  photoUri: string,
  width: number = 256,
  mimeType?: 'image/jpeg'
): Promise<string> {
  try {
    const image = new Image();
    image.src = photoUri;

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = (err) => reject(err);
    });

    const aspectRatio = image.height / image.width;
    const newHeight = Math.round(width * aspectRatio);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = newHeight;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Failed to get 2D context');
    }

    ctx.drawImage(image, 0, 0, width, newHeight);

    return mimeType ? canvas.toDataURL(mimeType, 0.8) : canvas.toDataURL();
  } catch (error) {
    console.error('Failed to resize image:', error);
    throw new Error('Failed to resize image');
  }
}

export async function createThumbnail(
  uri: string,
  width: number = 300
): Promise<{ uri: string; base64?: string; width: number; height: number }> {
  const dataUrl = await resizeImage(uri, width, 'image/jpeg');
  if (!dataUrl.startsWith('data:image/jpeg;base64,')) {
    throw new Error('Unable to encode thumbnail as JPEG');
  }

  const base64 = dataUrl.split(',')[1];
  const image = new Image();
  image.src = dataUrl;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = (error) => reject(error);
  });
  return { uri, base64, width: image.width, height: image.height };
}

export async function detectBarcodes(imageUri: string) {
  const readers = [
    'upc_reader',
    'upc_e_reader',
    'ean_reader',
    'ean_8_reader',
  ] as QuaggaJSCodeReader[];
  const attempts = [
    { patchSize: 'medium', halfSample: false, size: 800 },
    { patchSize: 'large', halfSample: false, size: 800 },
    { patchSize: 'small', halfSample: false, size: 800 },
    { patchSize: 'medium', halfSample: false, size: 0 },
    { patchSize: 'large', halfSample: false, size: 0 },
  ];

  for (const { patchSize, halfSample, size } of attempts) {
    const result = await Quagga.decodeSingle({
      src: imageUri,
      numOfWorkers: 0,
      locate: true,
      inputStream: { size },
      locator: { patchSize, halfSample },
      decoder: { readers },
    });

    if (result?.codeResult?.code) {
      return result.codeResult.code as string;
    }
  }

  return null;
}

export async function saveExerciseImage(tempUri: string, existingUri?: string): Promise<string> {
  return tempUri;
}

export async function deleteExerciseImage(imageUri: string): Promise<void> {}

export async function saveMealImage(tempUri: string, existingUri?: string): Promise<string> {
  return tempUri;
}

export async function deleteMealImage(imageUri: string): Promise<void> {}

export async function saveFoodImage(tempUri: string, existingUri?: string): Promise<string> {
  return tempUri;
}

export async function deleteFoodImage(imageUri: string): Promise<void> {}

export async function openCropperAsync(options: OpenCropperOptions): Promise<{
  path: string;
} | null> {
  return { path: options.imageUri };
}

export async function readFileAsStringAsync(fileUri: string, options: { encoding?: string } = {}) {
  if (fileUri.startsWith('web-backup://')) {
    const hash = fileUri.replace('web-backup://', '');
    const stored = await getWebBackupContent(hash);
    if (!stored) {
      throw new Error(`[WebBackup] Backup not found: ${hash}`);
    }

    const { decryptCyclePayloadsInDump } = await import('@/database/exportDbCore');
    const content = await decryptCyclePayloadsInDump(stored);

    return content;
  }

  try {
    const response = await fetch(fileUri);
    if (!response.ok) {
      throw new Error(`Failed to fetch file: ${response.statusText}`);
    }

    const blob = await response.blob();

    if (options.encoding === 'base64') {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          const base64Data = result.split(',')[1];
          resolve(base64Data);
        };

        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }

    return await blob.text();
  } catch (error) {
    console.error('[file.web.ts] Error reading file:', error);
    throw error;
  }
}

export function shouldSeedDevData() {
  if (typeof window !== 'undefined') {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('demoModeEnabled') === 'true';
  }

  return false;
}

export function shouldSeedLayoutAuditData() {
  if (process.env.EXPO_PUBLIC_SCREENSHOT_MODE !== '1' || typeof window === 'undefined') {
    return false;
  }

  return new URLSearchParams(window.location.search).get('layoutAuditData') === 'true';
}

export function shouldSeedRecipeScreenshotData() {
  if (process.env.EXPO_PUBLIC_SCREENSHOT_MODE !== '1' || typeof window === 'undefined') {
    return false;
  }

  return new URLSearchParams(window.location.search).get('recipeScreenshotData') === 'true';
}

async function ensureFoodImagesDir(): Promise<void> {}

export async function saveBase64ImageToFile(base64: string): Promise<string> {
  return Promise.resolve('');
}

export async function saveBase64ExerciseImage(base64: string): Promise<string> {
  return `data:image/jpeg;base64,${base64}`;
}

export async function saveBase64MealImage(_base64: string): Promise<string> {
  throw new Error('Saving shared meal photos is not available on web');
}

export async function copyImageToDocumentDirectory(sourceUri: string): Promise<string> {
  return Promise.resolve('');
}
