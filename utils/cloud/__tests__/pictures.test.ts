import { withOwnPictures, withoutPictures } from '@/utils/cloud/pictures';

const json = (value: unknown): string => JSON.stringify(value);

describe('withoutPictures', () => {
  it.each(['plain text', '', '42', '[1,2]', '{"text": "hi",  "kind": "note"}'])(
    'returns %p untouched',
    (text) => {
      expect(withoutPictures(text)).toBe(text);
    }
  );

  it('returns null for a message that is only a picture', () => {
    expect(withoutPictures(json({ type: 'image', image: 'aGVsbG8=' }))).toBeNull();
  });

  it.each(['data:image/png;base64,aGk=', 'file:///photo.jpg', 'content://media/1'])(
    'drops the local picture %s under any key',
    (picture) => {
      expect(withoutPictures(json({ photo: picture, name: 'Loggy' }))).toBe(
        json({ name: 'Loggy' })
      );
    }
  );

  it.each(['image', 'mealImageUri', 'imageUri', 'avatar'])(
    'drops a raw value under %s and keeps an https one',
    (key) => {
      expect(withoutPictures(json({ [key]: 'aGVsbG8=', name: 'a' }))).toBe(json({ name: 'a' }));

      const shared = json({ [key]: 'https://example.com/a.jpg', name: 'a' });

      expect(withoutPictures(shared)).toBe(shared);
    }
  );
});

describe('withOwnPictures', () => {
  it('puts this phone pictures back into a pulled document that lacks them', () => {
    const local = json({ name: 'old', avatar: 'data:image/png;base64,aGk=' });

    expect(JSON.parse(String(withOwnPictures(json({ name: 'new' }), local)))).toEqual({
      name: 'new',
      avatar: 'data:image/png;base64,aGk=',
    });
  });

  it('lets the pulled document win over the local picture', () => {
    const pulled = json({ avatar: 'https://example.com/new.jpg' });
    const local = json({ avatar: 'data:image/png;base64,aGk=' });

    expect(JSON.parse(String(withOwnPictures(pulled, local)))).toEqual(JSON.parse(pulled));
  });

  it('keeps a message that is only a picture when the pulled value is null', () => {
    const local = json({ type: 'image', image: 'aGVsbG8=' });

    expect(withOwnPictures(null, local)).toBe(local);
  });

  it.each([null, 'plain text', json({ name: 'a' })])(
    'returns the pulled value when the local value %p has no picture',
    (local) => {
      const pulled = json({ name: 'b' });

      expect(withOwnPictures(pulled, local)).toBe(pulled);
    }
  );
});
