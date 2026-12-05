import { attempt } from '@/utils/attempt';
import { handleError } from '@/utils/handleError';

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn(async () => undefined) }));

describe('attempt', () => {
  beforeEach(() => jest.mocked(handleError).mockClear());

  it('returns what the read returns and reports nothing', async () => {
    await expect(attempt('test.read', async () => 7, 0)).resolves.toBe(7);
    expect(handleError).not.toHaveBeenCalled();
  });

  it('returns the fallback and reports the failure quietly under its label', async () => {
    const failure = new Error('boom');

    await expect(
      attempt(
        'test.read',
        async () => {
          throw failure;
        },
        0
      )
    ).resolves.toBe(0);
    expect(handleError).toHaveBeenCalledWith(failure, 'test.read', { showSnackbar: false });
  });
});
