import { action } from 'storybook/actions';

// The catalogue never opens operating-system file dialogs or reads/writes personal files.
export { toFileUri } from '@/utils/fileUri';
export const detectBarcodes = async () => [];
export const downloadFile = async () => {
  action('Download file (preview only)')();
};

export const shareTextFile = async () => {
  action('Share file (preview only)')();
};

export const exportDatabase = async () => {
  action('Export synthetic data (preview only)')();
};

export const importDatabase = async () => {
  action('Import data (preview cancellation)')();
  return false;
};

export const resizeImage = async (uri: string) => uri;
export const createThumbnail = async (uri: string, width = 300) => ({ uri, width, height: width });
export const saveExerciseImage = async (uri: string) => uri;
export const saveMealImage = saveExerciseImage;
export const saveFoodImage = saveExerciseImage;
export const deleteExerciseImage = async () => {};

export const deleteMealImage = deleteExerciseImage;
export const deleteFoodImage = deleteExerciseImage;
export const openCropperAsync = async () => null;
export const readFileAsStringAsync = async () => {
  throw new Error('File reads unavailable in catalogue');
};

export const shouldSeedDevData = () => false;
export const shouldSeedLayoutAuditData = () => false;
export const shouldSeedRecipeScreenshotData = () => false;
export const saveBase64ImageToFile = async () => 'storybook://synthetic-image.jpg';
export const saveBase64ExerciseImage = saveBase64ImageToFile;
export const saveBase64MealImage = saveBase64ImageToFile;
export const copyImageToDocumentDirectory = async (uri: string) => uri;
