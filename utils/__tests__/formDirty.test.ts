import { isFormDirty } from '@/utils/formDirty';

describe('isFormDirty', () => {
  it('is clean when every field matches its seed', () => {
    expect(
      isFormDirty({ name: 'Row', sets: 3, tags: ['a'] }, { name: 'Row', sets: 3, tags: ['a'] })
    ).toBe(false);
  });

  it('is dirty when a field changed', () => {
    expect(isFormDirty({ name: 'Rows', sets: 3 }, { name: 'Row', sets: 3 })).toBe(true);
    expect(isFormDirty({ sets: 4 }, { sets: 3 })).toBe(true);
  });

  it('treats undefined, null and an empty string as the same blank value', () => {
    expect(isFormDirty({ note: '' }, { note: undefined })).toBe(false);
    expect(isFormDirty({ note: null }, {})).toBe(false);
    expect(isFormDirty({ note: 'x' }, {})).toBe(true);
  });

  it('keeps zero and false as real values', () => {
    expect(isFormDirty({ reps: 0 }, { reps: undefined })).toBe(true);
    expect(isFormDirty({ done: false }, {})).toBe(true);
  });

  it('compares arrays by length and order', () => {
    expect(isFormDirty({ ids: ['a', 'b'] }, { ids: ['a', 'b'] })).toBe(false);
    expect(isFormDirty({ ids: ['a', 'b'] }, { ids: ['b', 'a'] })).toBe(true);
    expect(isFormDirty({ ids: ['a'] }, { ids: ['a', 'b'] })).toBe(true);
  });

  it('compares nested records and dates by value', () => {
    expect(
      isFormDirty({ at: new Date(1000), f: { a: 1 } }, { at: new Date(1000), f: { a: 1 } })
    ).toBe(false);
    expect(isFormDirty({ at: new Date(2000) }, { at: new Date(1000) })).toBe(true);
    expect(isFormDirty({ f: { a: 2 } }, { f: { a: 1 } })).toBe(true);
  });
});
