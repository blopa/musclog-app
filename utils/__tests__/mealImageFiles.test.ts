import { copyMealImageFile, removeMealImageFile } from '@/utils/mealImageFiles';

const mockCopySync = jest.fn();
const mockDelete = jest.fn();
const mockCreate = jest.fn();
let mockFileExists = true;

jest.mock('expo-file-system', () => ({
  Paths: { document: 'file://documents/' },
  Directory: jest.fn().mockImplementation(() => ({ exists: false, create: mockCreate })),
  File: jest.fn().mockImplementation((...parts: unknown[]) => {
    const last = parts[parts.length - 1];
    const uri = typeof last === 'string' && parts.length === 1 ? last : `file://meals/${last}`;
    return {
      uri,
      get exists() {
        return mockFileExists;
      },
      copySync: mockCopySync,
      delete: mockDelete,
    };
  }),
}));

describe('mealImageFiles', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFileExists = true;
  });

  it('copies the photo to a new file name inside the meals folder', () => {
    const copy = copyMealImageFile('file://meals/original.jpg?cache=1');

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCopySync).toHaveBeenCalledTimes(1);
    expect(copy).toMatch(/^file:\/\/meals\/meal-\d+-[a-z0-9]+\.jpg$/);
    expect(copy).not.toContain('original');
  });

  it('gives two copies of the same photo two different files', () => {
    expect(copyMealImageFile('file://meals/a.jpg')).not.toBe(
      copyMealImageFile('file://meals/a.jpg')
    );
  });

  it('deletes an existing local photo', () => {
    removeMealImageFile('file://meals/a.jpg');

    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it('leaves remote photo addresses and missing files alone', () => {
    removeMealImageFile('https://example.com/a.jpg');
    mockFileExists = false;
    removeMealImageFile('file://meals/gone.jpg');

    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('never throws when the file system refuses to delete', () => {
    mockDelete.mockImplementationOnce(() => {
      throw new Error('locked');
    });

    expect(() => removeMealImageFile('file://meals/a.jpg')).not.toThrow();
  });
});
