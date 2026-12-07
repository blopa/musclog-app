import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const settle = () => new Promise((resolve) => setImmediate(resolve));

describe('inBackground', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reports a rejection under its context without a snackbar', async () => {
    const failure = new Error('boom');

    inBackground(Promise.reject(failure), 'Screen.task');
    await settle();

    expect(handleError).toHaveBeenCalledWith(failure, 'Screen.task', { showSnackbar: false });
  });

  it('stays quiet for a task that succeeds or returns nothing', async () => {
    inBackground(Promise.resolve('done'), 'Screen.task');
    inBackground(undefined, 'Screen.task');
    await settle();

    expect(handleError).not.toHaveBeenCalled();
  });
});
