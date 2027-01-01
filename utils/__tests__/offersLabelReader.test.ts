import { offersLabelReader } from '@/utils/offersLabelReader';

let mockDownloadable = true;

jest.mock('@/services/textReader', () => ({
  get isTextReaderDownloadable() {
    return mockDownloadable;
  },
}));

const ready = { hasCamera: true, trackingFocus: 'both' as const, canReadText: false };

beforeEach(() => {
  mockDownloadable = true;
});

it('offers the reader to someone who tracks food with a camera and no reader', () => {
  expect(offersLabelReader(ready)).toBe(true);
  expect(offersLabelReader({ ...ready, trackingFocus: 'nutrition' })).toBe(true);
});

it('does not offer the reader where it cannot be downloaded', () => {
  mockDownloadable = false;

  expect(offersLabelReader(ready)).toBe(false);
});

it('does not offer the reader without a camera', () => {
  expect(offersLabelReader({ ...ready, hasCamera: false })).toBe(false);
});

it('does not offer the reader to someone who only tracks workouts', () => {
  expect(offersLabelReader({ ...ready, trackingFocus: 'workout' })).toBe(false);
});

it('does not offer the reader once it is installed', () => {
  expect(offersLabelReader({ ...ready, canReadText: true })).toBe(false);
});
