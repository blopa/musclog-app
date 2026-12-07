import ExpoImageCropTool, { OpenCropperOptions } from '@bsky.app/expo-image-crop-tool';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import {
  cacheDirectory,
  copyAsync,
  documentDirectory,
  EncodingType,
  makeDirectoryAsync,
  readAsStringAsync,
  writeAsStringAsync,
} from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Sharing from 'expo-sharing';

import { dumpDatabase } from '@/database/exportDb';
import { restoreDatabase } from '@/database/importDb';

import { detectBarcodes } from './barcodeScanner';
import { timestampSlug } from './timestampSlug';
type ReadingOptions = NonNullable<Parameters<typeof readAsStringAsync>[1]>;

export { detectBarcodes };
export { toFileUri } from './fileUri';

type ExportDatabaseOptions = {
  includeDeletedRecords?: boolean;
};

function getExportFileName(): string {
  return `${timestampSlug()}-musclog-export.json`;
}

export async function downloadFile(uri: string, fileName?: string): Promise<void> {
  try {
    await Sharing.shareAsync(uri);
  } catch (error) {
    console.error('Error downloading file:', error);
    throw error;
  }
}

export async function shareTextFile(
  fileName: string,
  content: string,
  mimeType: string
): Promise<void> {
  if (!cacheDirectory) {
    throw new Error('Cache directory is not available');
  }

  const fileUri = `${cacheDirectory}${fileName}`;
  await writeAsStringAsync(fileUri, content);
  await Sharing.shareAsync(fileUri, { mimeType });
}

export async function exportDatabase(
  encryptionPhrase?: string,
  options: ExportDatabaseOptions = {}
): Promise<void> {
  try {
    const dbDump = await dumpDatabase(encryptionPhrase, options);
    if (!cacheDirectory) {
      throw new Error('Cache directory is not available');
    }

    const fileUri = `${cacheDirectory}${getExportFileName()}`;
    await writeAsStringAsync(fileUri, dbDump);
    await downloadFile(fileUri);
  } catch (error) {
    console.error('Error exporting database:', error);
    throw error;
  }
}

export async function importDatabase(decryptionPhrase?: string): Promise<boolean> {
  try {
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/json' });
    if (result.canceled || !result.assets?.[0]) {
      return false;
    }

    const { uri } = result.assets[0];
    const dbDump = await readAsStringAsync(uri);
    await restoreDatabase(dbDump, decryptionPhrase);

    return true;
  } catch (error) {
    console.error('Error importing database:', error);
    throw error;
  }
}

export async function resizeImage(photoUri: string, width: number = 512): Promise<string> {
  const manipulatedImage = await ImageManipulator.manipulateAsync(
    photoUri,
    [{ resize: { width } }],
    {
      compress: 0.7,
      format: ImageManipulator.SaveFormat.JPEG,
    }
  );

  return manipulatedImage.uri;
}

export async function createThumbnail(
  uri: string,
  width: number = 300
): Promise<{ uri: string; base64?: string; width: number; height: number }> {
  const result = await ImageManipulator.manipulateAsync(uri, [{ resize: { width } }], {
    compress: 0.7,
    format: ImageManipulator.SaveFormat.JPEG,
    base64: true,
  });
  return { uri: result.uri, base64: result.base64, width: result.width, height: result.height };
}

export async function saveExerciseImage(tempUri: string, existingUri?: string): Promise<string> {
  const exercisesDir = new Directory(Paths.document, 'exercises');
  if (!exercisesDir.exists) {
    exercisesDir.create();
  }

  const ext = tempUri.split('.').pop()?.split('?')[0] || 'jpg';
  const filename = `exercise-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const srcFile = new File(tempUri);
  const destFile = new File(exercisesDir, filename);
  srcFile.copySync(destFile);

  if (existingUri) {
    try {
      const oldFile = new File(existingUri);
      if (oldFile.exists) {
        oldFile.delete();
      }
    } catch {}
  }

  return destFile.uri;
}

export async function saveMealImage(tempUri: string, existingUri?: string): Promise<string> {
  const mealsDir = new Directory(Paths.document, 'meals');
  if (!mealsDir.exists) {
    mealsDir.create();
  }

  const ext = tempUri.split('.').pop()?.split('?')[0] || 'jpg';
  const filename = `meal-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const srcFile = new File(tempUri);
  const destFile = new File(mealsDir, filename);
  srcFile.copySync(destFile);

  if (existingUri) {
    try {
      const oldFile = new File(existingUri);
      if (oldFile.exists) {
        oldFile.delete();
      }
    } catch {}
  }

  return destFile.uri;
}

export async function saveFoodImage(tempUri: string, existingUri?: string): Promise<string> {
  const foodsDir = new Directory(Paths.document, 'foods');
  if (!foodsDir.exists) {
    foodsDir.create();
  }

  const ext = tempUri.split('.').pop()?.split('?')[0] || 'jpg';
  const filename = `food-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const srcFile = new File(tempUri);
  const destFile = new File(foodsDir, filename);
  srcFile.copySync(destFile);

  if (existingUri) {
    try {
      const oldFile = new File(existingUri);
      if (oldFile.exists) {
        oldFile.delete();
      }
    } catch {}
  }

  return destFile.uri;
}

export async function deleteExerciseImage(imageUri: string): Promise<void> {
  try {
    if (!imageUri.startsWith('file://')) {
      return;
    }

    const file = new File(imageUri);
    if (file.exists) {
      file.delete();
    }
  } catch {}
}

export async function deleteMealImage(imageUri: string): Promise<void> {
  try {
    if (!imageUri.startsWith('file://')) {
      return;
    }

    const file = new File(imageUri);
    if (file.exists) {
      file.delete();
    }
  } catch {}
}

export async function deleteFoodImage(imageUri: string): Promise<void> {
  try {
    if (!imageUri.startsWith('file://')) {
      return;
    }

    const file = new File(imageUri);
    if (file.exists) {
      file.delete();
    }
  } catch {}
}

export async function openCropperAsync(options: OpenCropperOptions) {
  try {
    return await ExpoImageCropTool.openCropperAsync(options);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.toLowerCase().includes('cancel')) {
      return null;
    }

    throw error;
  }
}

export async function readFileAsStringAsync(fileUri: string, options: ReadingOptions = {}) {
  return readAsStringAsync(fileUri, options);
}

export function shouldSeedDevData() {
  return false;
}

export function shouldSeedLayoutAuditData() {
  return false;
}

export function shouldSeedRecipeScreenshotData() {
  return false;
}

const FOOD_IMAGES_DIR = `${documentDirectory}food_images/`;
const MEAL_IMAGES_DIR = `${documentDirectory}meals/`;

async function ensureFoodImagesDir(): Promise<void> {
  await makeDirectoryAsync(FOOD_IMAGES_DIR, { intermediates: true });
}

export async function saveBase64ImageToFile(base64: string): Promise<string> {
  await ensureFoodImagesDir();
  const filename = `food_${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`;
  const destUri = `${FOOD_IMAGES_DIR}${filename}`;
  await writeAsStringAsync(destUri, base64, { encoding: EncodingType.Base64 });
  return destUri;
}

export async function saveBase64MealImage(base64: string): Promise<string> {
  await makeDirectoryAsync(MEAL_IMAGES_DIR, { intermediates: true });
  const filename = `meal-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
  const destUri = `${MEAL_IMAGES_DIR}${filename}`;
  await writeAsStringAsync(destUri, base64, { encoding: EncodingType.Base64 });
  return destUri;
}

export async function copyImageToDocumentDirectory(sourceUri: string): Promise<string> {
  await ensureFoodImagesDir();
  const ext = sourceUri.split('.').pop()?.split('?')[0] || 'jpg';
  const filename = `food_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
  const destUri = `${FOOD_IMAGES_DIR}${filename}`;
  await copyAsync({ from: sourceUri, to: destUri });
  return destUri;
}
