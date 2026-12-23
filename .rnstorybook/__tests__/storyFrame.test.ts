import {
  DEFAULT_DEVICE_CHOICE,
  DEFAULT_PREVIEW_CHOICE,
  FIT_DEVICE_ID,
  FRAME_MESSAGE_SOURCE,
  deviceSize,
  devicePresetById,
  displayableActionPayload,
  frameUrl,
  isFrameSearch,
  parseChildMessage,
  parseDeviceChoice,
  parseParentMessage,
  parsePreviewChoice,
  PREVIEW_ARG,
  previewArgsFromChoice,
  previewChoiceFromArgs,
  samePreviewChoice,
  serializableArgs,
  withoutPreviewArgs,
} from '../storyFrame';

const validState = {
  themeId: 'kinetic-depth',
  plated: true,
  background: false,
  args: { label: 'Save' },
};

describe('serializableArgs', () => {
  it('keeps strings, finite numbers, booleans, null, nested plain objects and arrays', () => {
    const args = {
      text: 'hi',
      count: 3,
      ratio: 0.5,
      flag: false,
      nothing: null,
      nested: { deep: { list: [1, 'two', true, null] } },
    };

    expect(serializableArgs(args)).toEqual(args);
  });

  it('drops functions, undefined values, NaN and Infinity', () => {
    const result = serializableArgs({
      fn: jest.fn(),
      arrow: () => 1,
      missing: undefined,
      nan: NaN,
      inf: Infinity,
      kept: 'yes',
    });

    expect(result).toEqual({ kept: 'yes' });
  });

  it('drops class instances and React-element-like objects', () => {
    const result = serializableArgs({
      date: new Date(0),
      element: { $$typeof: Symbol.for('react.element') },
      kept: 1,
    });

    expect(result).toEqual({ kept: 1 });
  });

  it('turns an unserializable array item into null', () => {
    expect(serializableArgs({ list: [1, () => 2, 3] })).toEqual({ list: [1, null, 3] });
  });

  it('drops a circular reference without throwing', () => {
    const circular: Record<string, unknown> = { x: 1 };
    circular.self = circular;

    expect(() => serializableArgs(circular)).not.toThrow();
    expect(serializableArgs(circular)).toEqual({ x: 1 });
  });

  it('drops objects beyond the depth limit', () => {
    const deep = { a: { b: { c: { d: { e: { f: { g: 1 } } } } } } };

    expect(serializableArgs(deep)).toEqual({ a: { b: { c: { d: { e: {} } } } } });
  });

  it('returns an empty object for undefined input', () => {
    expect(serializableArgs(undefined)).toEqual({});
  });

  it('survives structuredClone and JSON.stringify unchanged', () => {
    const result = serializableArgs({ a: [1, { b: 'c' }], d: null, e: true });

    expect(structuredClone(result)).toEqual(result);
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
  });
});

describe('displayableActionPayload', () => {
  it('labels functions, React-like elements, class instances and circular parts', () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    expect(displayableActionPayload(() => 1)).toBe('[Function]');
    expect(displayableActionPayload({ $$typeof: Symbol.for('react.element') })).toBe('[Element]');
    expect(displayableActionPayload(new Date(0))).toBe('[Object]');
    expect(displayableActionPayload(circular)).toEqual({ self: '[Unserializable]' });
  });

  it('produces a JSON-safe payload for an action with a function and a circular event', () => {
    const event: Record<string, unknown> = { type: 'press' };
    event.target = event;
    const payload = {
      id: 'x',
      data: { name: 'onPress', args: [() => 1, event] },
    };

    const result = displayableActionPayload(payload);

    expect(() => JSON.stringify(result)).not.toThrow();
    expect(JSON.parse(JSON.stringify(result))).toEqual({
      id: 'x',
      data: {
        name: 'onPress',
        args: ['[Function]', { type: 'press', target: '[Unserializable]' }],
      },
    });
  });
});

describe('device presets', () => {
  it('gives the iphone preset in portrait and landscape', () => {
    expect(devicePresetById('iphone')).toEqual({
      id: 'iphone',
      label: 'iPhone',
      width: 390,
      height: 844,
    });
    expect(deviceSize({ deviceId: 'iphone', landscape: false })).toEqual({
      width: 390,
      height: 844,
    });
    expect(deviceSize({ deviceId: 'iphone', landscape: true })).toEqual({
      width: 844,
      height: 390,
    });
  });

  it('returns null for an unknown id and for the fit choice', () => {
    expect(devicePresetById('nokia')).toBeUndefined();
    expect(deviceSize({ deviceId: 'nokia', landscape: false })).toBeNull();
    expect(deviceSize({ deviceId: FIT_DEVICE_ID, landscape: false })).toBeNull();
  });
});

describe('parseDeviceChoice', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['empty string', ''],
    ['invalid JSON', '{not json'],
    ['a JSON null', 'null'],
    ['a JSON string', '"iphone"'],
    ['a JSON array', '[1,2]'],
  ])('returns the default choice for %s', (_label, raw) => {
    expect(parseDeviceChoice(raw)).toEqual(DEFAULT_DEVICE_CHOICE);
  });

  it('falls back to the fit device for an unknown deviceId while keeping landscape', () => {
    expect(parseDeviceChoice('{"deviceId":"nokia","landscape":true}')).toEqual({
      deviceId: FIT_DEVICE_ID,
      landscape: true,
    });
  });

  it('keeps a known deviceId', () => {
    expect(parseDeviceChoice('{"deviceId":"pixel","landscape":false}')).toEqual({
      deviceId: 'pixel',
      landscape: false,
    });
  });

  it('reads landscape as true only for the boolean true', () => {
    expect(parseDeviceChoice('{"deviceId":"pixel","landscape":"true"}').landscape).toBe(false);
    expect(parseDeviceChoice('{"deviceId":"pixel","landscape":1}').landscape).toBe(false);
    expect(parseDeviceChoice('{"deviceId":"pixel","landscape":true}').landscape).toBe(true);
  });
});

describe('previewChoiceFromArgs', () => {
  it('reads the preview controls out of the story args', () => {
    expect(
      previewChoiceFromArgs({
        [PREVIEW_ARG.theme]: 'kinetic-depth',
        [PREVIEW_ARG.plated]: false,
        [PREVIEW_ARG.background]: false,
        [PREVIEW_ARG.device]: 'pixel',
        [PREVIEW_ARG.rotate]: true,
        label: 'Save',
      })
    ).toEqual({
      themeId: 'kinetic-depth',
      plated: false,
      background: false,
      deviceId: 'pixel',
      landscape: true,
    });
  });

  it.each([[undefined], [{}], [{ label: 'Save' }]])(
    'falls back to the default choice for %j',
    (args) => {
      expect(previewChoiceFromArgs(args)).toEqual(DEFAULT_PREVIEW_CHOICE);
    }
  );

  it('ignores a value of the wrong type or an unknown device', () => {
    expect(
      previewChoiceFromArgs({
        [PREVIEW_ARG.theme]: 3,
        [PREVIEW_ARG.plated]: 'yes',
        [PREVIEW_ARG.background]: null,
        [PREVIEW_ARG.device]: 'nokia',
        [PREVIEW_ARG.rotate]: 'true',
      })
    ).toEqual(DEFAULT_PREVIEW_CHOICE);
  });

  it('round-trips through previewArgsFromChoice', () => {
    const choice = {
      themeId: 'kinetic-depth',
      plated: false,
      background: true,
      deviceId: 'tablet',
      landscape: true,
    };

    expect(previewChoiceFromArgs(previewArgsFromChoice(choice))).toEqual(choice);
  });
});

describe('withoutPreviewArgs', () => {
  it('removes only the preview controls', () => {
    const args = {
      ...previewArgsFromChoice(DEFAULT_PREVIEW_CHOICE),
      label: 'Save',
      disabled: true,
    };

    expect(withoutPreviewArgs(args)).toEqual({ label: 'Save', disabled: true });
  });

  it('returns an empty object without args', () => {
    expect(withoutPreviewArgs(undefined)).toEqual({});
  });
});

describe('samePreviewChoice', () => {
  it('compares every field', () => {
    expect(samePreviewChoice(DEFAULT_PREVIEW_CHOICE, { ...DEFAULT_PREVIEW_CHOICE })).toBe(true);
    expect(
      samePreviewChoice(DEFAULT_PREVIEW_CHOICE, { ...DEFAULT_PREVIEW_CHOICE, themeId: 'x' })
    ).toBe(false);
    expect(
      samePreviewChoice(DEFAULT_PREVIEW_CHOICE, { ...DEFAULT_PREVIEW_CHOICE, plated: false })
    ).toBe(false);
    expect(
      samePreviewChoice(DEFAULT_PREVIEW_CHOICE, { ...DEFAULT_PREVIEW_CHOICE, background: false })
    ).toBe(false);
    expect(
      samePreviewChoice(DEFAULT_PREVIEW_CHOICE, { ...DEFAULT_PREVIEW_CHOICE, deviceId: 'pixel' })
    ).toBe(false);
    expect(
      samePreviewChoice(DEFAULT_PREVIEW_CHOICE, { ...DEFAULT_PREVIEW_CHOICE, landscape: true })
    ).toBe(false);
  });
});

describe('parsePreviewChoice', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['empty string', ''],
    ['invalid JSON', '{not json'],
    ['a JSON array', '[1,2]'],
    ['a JSON string', '"iphone"'],
  ])('returns the default choice for %s', (_label, raw) => {
    expect(parsePreviewChoice(raw)).toEqual(DEFAULT_PREVIEW_CHOICE);
  });

  it('keeps a stored choice and repairs the fields that are not valid', () => {
    expect(
      parsePreviewChoice(
        '{"themeId":"kinetic-depth","plated":false,"background":"no","deviceId":"nokia","landscape":true}'
      )
    ).toEqual({
      themeId: 'kinetic-depth',
      plated: false,
      background: DEFAULT_PREVIEW_CHOICE.background,
      deviceId: FIT_DEVICE_ID,
      landscape: true,
    });
  });
});

describe('isFrameSearch', () => {
  it('is true only for musclogFrame=1', () => {
    expect(isFrameSearch('?musclogFrame=1')).toBe(true);
    expect(isFrameSearch('')).toBe(false);
    expect(isFrameSearch(undefined)).toBe(false);
    expect(isFrameSearch(null)).toBe(false);
    expect(isFrameSearch('?musclogFrame=0')).toBe(false);
    expect(isFrameSearch('?other=1&page=2')).toBe(false);
  });
});

describe('frameUrl', () => {
  it('keeps origin and path and sets only the frame and story query, without a hash', () => {
    const out = new URL(
      frameUrl('http://localhost:8081/some/path?old=1#hash', 'theme-button--primary')
    );

    expect(out.origin).toBe('http://localhost:8081');
    expect(out.pathname).toBe('/some/path');
    expect(out.hash).toBe('');
    expect(Array.from(out.searchParams.entries())).toEqual([
      ['musclogFrame', '1'],
      ['STORYBOOK_STORY_ID', 'theme-button--primary'],
    ]);
  });

  it('encodes a story id that needs escaping', () => {
    const storyId = 'a b/c?d&e=f';
    const out = new URL(frameUrl('http://localhost:8081/', storyId));

    expect(out.searchParams.get('STORYBOOK_STORY_ID')).toBe(storyId);
    expect(out.searchParams.get('musclogFrame')).toBe('1');
  });
});

describe('parseParentMessage', () => {
  const message = { source: FRAME_MESSAGE_SOURCE, type: 'state', state: validState };

  it('accepts a well-formed state message', () => {
    expect(parseParentMessage(message)).toEqual(message);
  });

  it('rejects a wrong source or type', () => {
    expect(parseParentMessage({ ...message, source: 'other' })).toBeNull();
    expect(parseParentMessage({ ...message, type: 'ready' })).toBeNull();
  });

  it('rejects invalid state fields', () => {
    expect(parseParentMessage({ ...message, state: { ...validState, themeId: 1 } })).toBeNull();
    expect(parseParentMessage({ ...message, state: { ...validState, plated: 'yes' } })).toBeNull();
    expect(
      parseParentMessage({ ...message, state: { ...validState, background: undefined } })
    ).toBeNull();
    expect(parseParentMessage({ ...message, state: { ...validState, args: [] } })).toBeNull();
    expect(parseParentMessage({ ...message, state: { ...validState, args: null } })).toBeNull();
    expect(parseParentMessage({ ...message, state: undefined })).toBeNull();
  });

  it('rejects non-object input', () => {
    expect(parseParentMessage(null)).toBeNull();
    expect(parseParentMessage('state')).toBeNull();
    expect(parseParentMessage([message])).toBeNull();
  });
});

describe('parseChildMessage', () => {
  it('accepts a ready message', () => {
    expect(parseChildMessage({ source: FRAME_MESSAGE_SOURCE, type: 'ready' })).toEqual({
      source: FRAME_MESSAGE_SOURCE,
      type: 'ready',
    });
  });

  it('accepts an action message with a payload', () => {
    expect(
      parseChildMessage({
        source: FRAME_MESSAGE_SOURCE,
        type: 'action',
        payload: { name: 'onPress' },
      })
    ).toEqual({ source: FRAME_MESSAGE_SOURCE, type: 'action', payload: { name: 'onPress' } });
  });

  it('rejects an action without a payload key', () => {
    expect(parseChildMessage({ source: FRAME_MESSAGE_SOURCE, type: 'action' })).toBeNull();
  });

  it('rejects a wrong source, an unknown type and non-objects', () => {
    expect(parseChildMessage({ source: 'other', type: 'ready' })).toBeNull();
    expect(parseChildMessage({ source: FRAME_MESSAGE_SOURCE, type: 'hello' })).toBeNull();
    expect(parseChildMessage(null)).toBeNull();
    expect(parseChildMessage('ready')).toBeNull();
  });
});
