import { handleError } from '@/utils/handleError';

export async function attempt<T>(label: string, read: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await read();
  } catch (error) {
    void handleError(error, label, { showSnackbar: false });

    return fallback;
  }
}
