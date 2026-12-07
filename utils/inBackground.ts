import { handleError } from '@/utils/handleError';

export function inBackground(task: PromiseLike<unknown> | null | void, context: string): void {
  Promise.resolve(task).catch((error: unknown) => {
    void handleError(error, context, { showSnackbar: false });
  });
}
