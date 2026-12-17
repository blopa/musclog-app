import { Directory, File, Paths } from 'expo-file-system';

export function copyMealImageFile(sourceUri: string): string {
  const mealsDir = new Directory(Paths.document, 'meals');
  if (!mealsDir.exists) {
    mealsDir.create();
  }

  const ext = sourceUri.split('.').pop()?.split('?')[0] || 'jpg';
  const filename = `meal-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const destFile = new File(mealsDir, filename);
  new File(sourceUri).copySync(destFile);

  return destFile.uri;
}

export function removeMealImageFile(imageUri: string): void {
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
