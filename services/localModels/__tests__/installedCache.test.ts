import { cachedRead } from '@/services/localModels/installedCache';

describe('cachedRead', () => {
  it('loads once until cleared', async () => {
    const load = jest.fn(async () => ({ value: 1 }));
    const cache = cachedRead(load);

    const first = await cache.get();
    expect(await cache.get()).toBe(first);
    expect(load).toHaveBeenCalledTimes(1);

    cache.clear();
    await cache.get();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('forgets a rejected load so the next get reads again', async () => {
    const load = jest
      .fn<Promise<string>, []>()
      .mockRejectedValueOnce(new Error('disk'))
      .mockResolvedValueOnce('ok');
    const cache = cachedRead(load);

    await expect(cache.get()).rejects.toThrow('disk');
    await expect(cache.get()).resolves.toBe('ok');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('does not let a stale rejection erase a newer load', async () => {
    let rejectFirst: (error: Error) => void = () => undefined;
    const load = jest
      .fn<Promise<string>, []>()
      .mockImplementationOnce(() => new Promise<string>((_, reject) => (rejectFirst = reject)))
      .mockResolvedValueOnce('fresh');
    const cache = cachedRead(load);

    const stale = cache.get();
    cache.clear();
    const fresh = cache.get();
    rejectFirst(new Error('old'));

    await expect(stale).rejects.toThrow('old');
    await expect(fresh).resolves.toBe('fresh');
    await expect(cache.get()).resolves.toBe('fresh');
    expect(load).toHaveBeenCalledTimes(2);
  });
});
