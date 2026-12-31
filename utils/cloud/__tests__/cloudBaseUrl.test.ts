import { cloudBaseUrl } from '../cloudBaseUrl';

const realDev = __DEV__;

afterEach(() => {
  delete process.env.EXPO_PUBLIC_CLOUD_BASE_URL;
  (global as { __DEV__: boolean }).__DEV__ = realDev;
});

describe('cloudBaseUrl', () => {
  it.each([
    [undefined, true, null],
    ['', true, null],
    ['http://cloud.example', true, 'http://cloud.example'],
    ['http://cloud.example', false, null],
    ['https://cloud.example', false, 'https://cloud.example'],
    ['ftp://cloud.example', true, null],
  ])('reads %s with dev=%s', (url, isDev, expected) => {
    (global as { __DEV__: boolean }).__DEV__ = isDev;

    if (url !== undefined) {
      process.env.EXPO_PUBLIC_CLOUD_BASE_URL = url;
    }

    expect(cloudBaseUrl()).toBe(expected);
  });
});
