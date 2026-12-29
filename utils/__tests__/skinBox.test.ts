import { skinBoxVariables, splitSkinClasses, splitSkinStyle } from 'platework/src/theme/skinBox';

describe('splitSkinClasses', () => {
  it('sends margins, self alignment, flex-1 and relative widths to the outer box', () => {
    const result = splitSkinClasses('mt-2 mx-4 self-end flex-1 w-full w-1/2 w-[60%]');

    expect(result.outer).toBe('mt-2 mx-4 self-end flex-1 w-full w-1/2 w-[60%]');
    expect(result.inner).toBe('');
  });

  it('sends the long flex names and relative heights to the outer box', () => {
    const result = splitSkinClasses('flex-grow flex-shrink-0 h-full h-1/2 h-[60%]');

    expect(result.outer).toBe('flex-grow flex-shrink-0 h-full h-1/2 h-[60%]');
    expect(result.inner).toBe('');
  });

  it('keeps padding, row layout, gap and alignment inside the plate', () => {
    const result = splitSkinClasses('p-4 flex-row gap-2 items-center');

    expect(result.inner).toBe('p-4 flex-row gap-2 items-center');
    expect(result.outer).toBe('');
  });

  it('drops background, border, radius, shadow and overflow classes', () => {
    const result = splitSkinClasses(
      'bg-background-card border border-border rounded-card shadow-md overflow-hidden p-2'
    );

    expect(result.inner).toBe('p-2');
    expect(result.outer).toBe('');
  });

  it('drops interaction variants of surface and layout classes', () => {
    const result = splitSkinClasses('active:bg-accent-primary hover:opacity-80 focus:border-2 p-3');

    expect(result.inner).toBe('p-3');
    expect(result.outer).toBe('');
  });

  it('returns two empty strings for empty input', () => {
    expect(splitSkinClasses()).toEqual({ outer: '', inner: '' });
    expect(splitSkinClasses('')).toEqual({ outer: '', inner: '' });
  });
});

describe('splitSkinStyle', () => {
  it('sends margin, position and flex-basis keys to the outer box', () => {
    const result = splitSkinStyle({
      marginTop: 8,
      position: 'absolute',
      flexBasis: 0,
      alignSelf: 'center',
    });

    expect(result.outer).toEqual({
      marginTop: 8,
      position: 'absolute',
      flexBasis: 0,
      alignSelf: 'center',
    });
    expect(result.inner).toEqual({});
  });

  it('sends a relative height to the outer box and keeps a fixed one inside', () => {
    expect(splitSkinStyle({ height: '100%' }).outer).toEqual({ height: '100%' });
    expect(splitSkinStyle({ height: 48 }).inner).toEqual({ height: 48 });
  });

  it('keeps padding and gap inside the plate', () => {
    const result = splitSkinStyle({ padding: 12, gap: 4 });

    expect(result.inner).toEqual({ padding: 12, gap: 4 });
    expect(result.outer).toEqual({});
  });

  it('keeps a one-sided accent border on the face', () => {
    const result = splitSkinStyle({ borderLeftWidth: 6, borderLeftColor: '#f00' });

    expect(result.inner).toEqual({ borderLeftWidth: 6, borderLeftColor: '#f00' });
    expect(result.outer).toEqual({});
  });

  it('drops background, border, shadow, elevation and overflow keys', () => {
    const result = splitSkinStyle({
      backgroundColor: '#fff',
      borderWidth: 1,
      borderColor: '#000',
      shadowColor: '#000',
      elevation: 3,
      overflow: 'hidden',
    });

    expect(result.inner).toEqual({});
    expect(result.outer).toEqual({});
  });

  it('sends a percentage width outside and a numeric width inside', () => {
    expect(splitSkinStyle({ width: '50%' }).outer).toEqual({ width: '50%' });
    expect(splitSkinStyle({ width: 120 }).inner).toEqual({ width: 120 });
  });

  it('returns two empty objects for undefined style', () => {
    expect(splitSkinStyle(undefined)).toEqual({ outer: {}, inner: {} });
  });
});

describe('skinBoxVariables', () => {
  const ink = '#112233';
  const fill = '#AABBCC';

  it('keeps a tinted fill inside a bright box a faint wash of its ink', () => {
    const result = skinBoxVariables(
      { '--c-tint-primary': '20 30 10', '--c-tint-error': '30 10 10' },
      { ink, fill, web: true }
    );

    expect(result).toEqual({
      '--c-tint-primary': '155 172 189',
      '--c-tint-error': '155 172 189',
    });
  });

  it('keeps a strong tint stronger than the plain one inside a bright box', () => {
    const result = skinBoxVariables(
      { '--c-tint-error': '30 10 10', '--c-tint-error-strong': '40 10 10' },
      { ink, fill, web: true }
    );

    expect(result['--c-tint-error-strong']).toBe('139 156 173');
    expect(result['--c-tint-error-strong']).not.toBe(result['--c-tint-error']);
  });

  it('points text, status, accent, ink and border variables at the ink colour', () => {
    const result = skinBoxVariables(
      {
        '--c-text-primary': '#000000',
        '--c-status-error': '#ff0000',
        '--c-accent-primary': '#00ff00',
        '--c-ink-soft': '#777777',
        '--c-border-light': '#888888',
      },
      { ink, fill, web: true }
    );

    expect(result).toEqual({
      '--c-text-primary': ink,
      '--c-status-error': ink,
      '--c-accent-primary': ink,
      '--c-ink-soft': ink,
      '--c-border-light': ink,
    });
  });

  it('points background and on-accent variables at the fill colour', () => {
    const result = skinBoxVariables(
      { '--c-bg-card': '#101010', '--c-text-on-accent': '#ffffff' },
      { ink, fill, web: true }
    );

    expect(result).toEqual({ '--c-bg-card': fill, '--c-text-on-accent': fill });
  });

  it('inks on-accent text on a box that is itself the accent surface', () => {
    const result = skinBoxVariables(
      { '--c-bg-card': '#101010', '--c-text-on-accent': '#ffffff' },
      { ink, fill, web: true, isAccentSurface: true }
    );

    expect(result).toEqual({ '--c-bg-card': fill, '--c-text-on-accent': ink });
  });

  it('leaves variables outside the ink and fill families out', () => {
    const result = skinBoxVariables(
      { '--radius-card': '12px', '--shadow-soft': 'none' },
      { ink, fill, web: true }
    );

    expect(result).toEqual({});
  });

  it('writes a channel template as a space separated string on web', () => {
    const result = skinBoxVariables({ '--c-text-primary': '1 2 3' }, { ink, fill, web: true });

    expect(result).toEqual({ '--c-text-primary': '17 34 51' });
  });

  it('writes a channel template as a number tuple off web', () => {
    const result = skinBoxVariables({ '--c-text-primary': '1 2 3' }, { ink, fill, web: false });

    expect(result).toEqual({ '--c-text-primary': [17, 34, 51] });
  });

  it('writes a non-channel template value as the colour string', () => {
    const result = skinBoxVariables(
      { '--c-text-primary': 'rgb(1, 2, 3)' },
      { ink, fill, web: false }
    );

    expect(result).toEqual({ '--c-text-primary': ink });
  });
});
