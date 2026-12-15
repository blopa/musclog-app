import {
  applySpeechResult,
  browserHasSpeechRecognition,
  canSwitchCenterAction,
  commitInterim,
  EMPTY_TRANSCRIPT,
  MAX_LOCKED_SILENT_RESTARTS,
  MIN_VOICE_HOLD_MS,
  resolveNavCenterAction,
  shouldResumeLockedHold,
  transcriptText,
  VOICE_CAPTION_MAX_CHARS,
  voiceCaption,
  voiceCaptionSize,
  voiceFailureForError,
  voiceOutcome,
} from '@/utils/voiceInput';
import { SETTINGS } from '@/constants/settingDefinitions';
import { parseNavCenterAction } from '@/constants/settings';

describe('browserHasSpeechRecognition', () => {
  it.each(['SpeechRecognition', 'webkitSpeechRecognition'])('is true with %s', (name) => {
    expect(browserHasSpeechRecognition({ [name]: {} })).toBe(true);
  });

  it('is false with neither constructor', () => {
    expect(browserHasSpeechRecognition({})).toBe(false);
  });
});

describe('resolveNavCenterAction', () => {
  it.each([true, false])('keeps a voice choice as voice (camera present: %s)', (hasCamera) => {
    expect(resolveNavCenterAction('voice', { hasCamera })).toBe('voice');
    expect(
      resolveNavCenterAction('voice', { hasCamera, focus: 'nutrition', voiceCommandsReady: false })
    ).toBe('voice');
  });

  it('shows the camera when chosen and a camera exists', () => {
    expect(
      resolveNavCenterAction('camera', {
        hasCamera: true,
        focus: 'workout',
        voiceCommandsReady: true,
      })
    ).toBe('camera');
  });

  it('shows nothing for a camera choice on a device without a camera', () => {
    expect(
      resolveNavCenterAction('camera', {
        hasCamera: false,
        focus: 'workout',
        voiceCommandsReady: true,
      })
    ).toBeNull();
  });

  it.each([true, false])(
    'resolves auto to voice on a workout focus when voice commands are ready (camera: %s)',
    (hasCamera) => {
      expect(
        resolveNavCenterAction('auto', {
          hasCamera,
          focus: 'workout',
          voiceCommandsReady: true,
        })
      ).toBe('voice');
    }
  );

  it('falls back from auto on a workout focus when voice commands are not ready', () => {
    expect(
      resolveNavCenterAction('auto', {
        hasCamera: true,
        focus: 'workout',
        voiceCommandsReady: false,
      })
    ).toBe('camera');
    expect(
      resolveNavCenterAction('auto', {
        hasCamera: false,
        focus: 'workout',
        voiceCommandsReady: false,
      })
    ).toBeNull();
    expect(resolveNavCenterAction('auto', { hasCamera: false, focus: 'workout' })).toBeNull();
  });

  it.each(['both', 'nutrition', undefined] as const)(
    'resolves auto on %s focus to camera first, then voice if ready, then null',
    (focus) => {
      expect(
        resolveNavCenterAction('auto', {
          hasCamera: true,
          focus,
          voiceCommandsReady: true,
        })
      ).toBe('camera');
      expect(
        resolveNavCenterAction('auto', {
          hasCamera: true,
          focus,
          voiceCommandsReady: false,
        })
      ).toBe('camera');
      expect(
        resolveNavCenterAction('auto', {
          hasCamera: false,
          focus,
          voiceCommandsReady: true,
        })
      ).toBe('voice');
      expect(
        resolveNavCenterAction('auto', {
          hasCamera: false,
          focus,
          voiceCommandsReady: false,
        })
      ).toBeNull();
    }
  );
});

describe('canSwitchCenterAction', () => {
  it('needs a camera to switch at all', () => {
    expect(canSwitchCenterAction('voice', { hasCamera: false, voiceReady: true })).toBe(false);
    expect(canSwitchCenterAction('camera', { hasCamera: false, voiceReady: true })).toBe(false);
  });

  it('lets a microphone that cannot record switch to the camera', () => {
    expect(canSwitchCenterAction('voice', { hasCamera: true, voiceReady: false })).toBe(true);
  });

  it('keeps the camera from switching to a microphone that cannot record yet', () => {
    expect(canSwitchCenterAction('camera', { hasCamera: true, voiceReady: false })).toBe(false);
    expect(canSwitchCenterAction('camera', { hasCamera: true, voiceReady: true })).toBe(true);
  });
});

describe('applySpeechResult and transcriptText', () => {
  it('replaces the interim with the next interim', () => {
    let transcript = applySpeechResult(EMPTY_TRANSCRIPT, { text: '  how ', isFinal: false });
    expect(transcript).toEqual({ finals: [], interim: 'how' });
    transcript = applySpeechResult(transcript, { text: 'how are', isFinal: false });
    expect(transcript).toEqual({ finals: [], interim: 'how are' });
  });

  it('appends a trimmed final and clears the interim', () => {
    const start = { finals: ['hello'], interim: 'there' };
    const next = applySpeechResult(start, { text: ' hello there ', isFinal: true });
    expect(next).toEqual({ finals: ['hello', 'hello there'], interim: '' });
  });

  it('adds nothing for an empty or whitespace final and clears the interim', () => {
    const start = { finals: ['hello'], interim: 'maybe' };
    expect(applySpeechResult(start, { text: '', isFinal: true })).toEqual({
      finals: ['hello'],
      interim: '',
    });
    expect(applySpeechResult(start, { text: '   ', isFinal: true })).toEqual({
      finals: ['hello'],
      interim: '',
    });
  });

  it('joins finals then interim with single spaces, skipping empty parts', () => {
    expect(transcriptText({ finals: ['hello there'], interim: 'how are' })).toBe(
      'hello there how are'
    );
    expect(transcriptText({ finals: ['', 'one', 'two'], interim: '' })).toBe('one two');
    expect(transcriptText(EMPTY_TRANSCRIPT)).toBe('');
  });

  it('does not mutate the input transcript', () => {
    const start = { finals: ['a'], interim: 'b' };
    const snapshot = JSON.parse(JSON.stringify(start));
    applySpeechResult(start, { text: 'c', isFinal: true });
    applySpeechResult(start, { text: 'd', isFinal: false });
    expect(start).toEqual(snapshot);
  });
});

describe('voiceFailureForError', () => {
  it.each([
    ['aborted', null],
    ['not-allowed', 'permission'],
    ['language-not-supported', 'languageMissing'],
    ['service-not-allowed', 'unavailable'],
    ['network', 'unavailable'],
    ['no-speech', 'nothingHeard'],
    ['speech-timeout', 'nothingHeard'],
    ['audio-capture', 'failed'],
    ['interrupted', 'failed'],
    ['bad-grammar', 'failed'],
    ['busy', 'failed'],
    ['client', 'failed'],
    ['too-many-requests', 'failed'],
    ['unknown', 'failed'],
    ['something-new', 'failed'],
  ])('maps %p to %p', (code, expected) => {
    expect(voiceFailureForError(code)).toBe(expected);
  });
});

describe('voiceOutcome', () => {
  const long = MIN_VOICE_HOLD_MS;

  it('shows any non-blank text trimmed, even with a failure or a short hold', () => {
    expect(voiceOutcome({ text: '  hi there ', failure: null, heldMs: long })).toEqual({
      kind: 'text',
      text: 'hi there',
    });
    expect(voiceOutcome({ text: 'hi', failure: 'failed', heldMs: 0 })).toEqual({
      kind: 'text',
      text: 'hi',
    });
    expect(voiceOutcome({ text: 'hi', failure: 'permission', heldMs: 0 })).toEqual({
      kind: 'text',
      text: 'hi',
    });
  });

  it.each(['permission', 'languageMissing', 'unavailable'] as const)(
    'shows the blocking failure %s even for a zero hold',
    (failure) => {
      expect(voiceOutcome({ text: '', failure, heldMs: 0 })).toEqual({
        kind: 'failure',
        failure,
      });
    }
  );

  it.each(['failed', 'nothingHeard', null] as const)(
    'treats a short blank hold with %p as a tap',
    (failure) => {
      expect(voiceOutcome({ text: '  ', failure, heldMs: MIN_VOICE_HOLD_MS - 1 })).toEqual({
        kind: 'tooShort',
      });
    }
  );

  it('reports a failure for a long blank hold', () => {
    expect(voiceOutcome({ text: '', failure: 'failed', heldMs: MIN_VOICE_HOLD_MS * 3 })).toEqual({
      kind: 'failure',
      failure: 'failed',
    });
  });

  it('reports nothingHeard for a long blank hold with no failure', () => {
    expect(voiceOutcome({ text: '', failure: null, heldMs: MIN_VOICE_HOLD_MS * 3 })).toEqual({
      kind: 'failure',
      failure: 'nothingHeard',
    });
  });

  it('counts exactly the minimum hold as long', () => {
    expect(voiceOutcome({ text: '', failure: null, heldMs: MIN_VOICE_HOLD_MS })).toEqual({
      kind: 'failure',
      failure: 'nothingHeard',
    });
  });
});

describe('parseNavCenterAction and SETTINGS.navCenterAction', () => {
  it('parses known values and falls back to auto', () => {
    expect(parseNavCenterAction('auto')).toBe('auto');
    expect(parseNavCenterAction('voice')).toBe('voice');
    expect(parseNavCenterAction('camera')).toBe('camera');
    expect(parseNavCenterAction('')).toBe('auto');
    expect(parseNavCenterAction('VOICE')).toBe('auto');
    expect(parseNavCenterAction('mic')).toBe('auto');
    expect(parseNavCenterAction(null)).toBe('auto');
    expect(parseNavCenterAction(undefined)).toBe('auto');
  });

  it('defaults to auto with the nav_center_action key', () => {
    expect(SETTINGS.navCenterAction.defaultValue).toBe('auto');
    expect(SETTINGS.navCenterAction.type).toBe('nav_center_action');
  });

  it('round-trips voice through serialize and parse', () => {
    const raw = SETTINGS.navCenterAction.serialize('voice');
    expect(SETTINGS.navCenterAction.parse(raw)).toBe('voice');
  });
});

describe('voiceCaption', () => {
  it('returns short text trimmed', () => {
    expect(voiceCaption('  two eggs  ')).toBe('two eggs');
  });

  it('keeps the end of long text, from a word boundary, led by an ellipsis', () => {
    const words = Array.from({ length: 80 }, (_, i) => `word${i}`).join(' ');
    const caption = voiceCaption(words);

    expect(caption.startsWith('…')).toBe(true);
    expect(caption.length - 1).toBeLessThanOrEqual(VOICE_CAPTION_MAX_CHARS);
    expect(caption.endsWith('word79')).toBe(true);
    expect(words).toContain(` ${caption.slice(1).split(' ')[0]} `);
  });

  it('keeps the raw tail of a long single word', () => {
    const word = 'a'.repeat(50) + 'b'.repeat(50);
    expect(voiceCaption(word, 60)).toBe(`…${word.slice(-60)}`);
  });

  it('honours a custom maximum', () => {
    const caption = voiceCaption('one two three four five six', 12);

    expect(caption.startsWith('…')).toBe(true);
    expect(caption.slice(1).length).toBeLessThanOrEqual(12);
    expect(caption.endsWith('six')).toBe(true);
  });
});

describe('voiceCaptionSize', () => {
  it('steps down as the caption grows', () => {
    expect(voiceCaptionSize('a'.repeat(60))).toBe('large');
    expect(voiceCaptionSize('a'.repeat(61))).toBe('medium');
    expect(voiceCaptionSize('a'.repeat(140))).toBe('medium');
    expect(voiceCaptionSize('a'.repeat(141))).toBe('small');
  });
});

describe('a locked hold', () => {
  it('keeps the words being spoken across a restart', () => {
    expect(commitInterim({ finals: ['a'], interim: 'b' })).toEqual({
      finals: ['a', 'b'],
      interim: '',
    });
  });

  it('resumes only after silence, and not forever', () => {
    expect(shouldResumeLockedHold({ failure: null, silentRestarts: 0 })).toBe(true);
    expect(shouldResumeLockedHold({ failure: 'nothingHeard', silentRestarts: 1 })).toBe(true);
    expect(shouldResumeLockedHold({ failure: 'permission', silentRestarts: 0 })).toBe(false);
    expect(
      shouldResumeLockedHold({ failure: null, silentRestarts: MAX_LOCKED_SILENT_RESTARTS })
    ).toBe(false);
  });
});
