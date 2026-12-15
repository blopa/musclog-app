import { retryOnResetError } from '@/database/retryOnResetError';

const resetError = () =>
  new Error('Cannot call database.adapter.underlyingAdapter while the database is being reset');

describe('retryOnResetError', () => {
  it('returns the result of a query that works', async () => {
    await expect(retryOnResetError(async () => 3)).resolves.toBe(3);
  });

  it('tries again while the database is being reset and returns the first answer it gets', async () => {
    const query = jest
      .fn<Promise<number>, []>()
      .mockRejectedValueOnce(resetError())
      .mockResolvedValueOnce(7);

    await expect(retryOnResetError(query, 3, 1)).resolves.toBe(7);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('gives up after the last attempt', async () => {
    const query = jest.fn<Promise<number>, []>().mockRejectedValue(resetError());

    await expect(retryOnResetError(query, 3, 1)).rejects.toThrow('being reset');
    expect(query).toHaveBeenCalledTimes(3);
  });

  it('does not retry an error that is not about a reset', async () => {
    const query = jest.fn<Promise<number>, []>().mockRejectedValue(new Error('no such table'));

    await expect(retryOnResetError(query, 3, 1)).rejects.toThrow('no such table');
    expect(query).toHaveBeenCalledTimes(1);
  });
});
