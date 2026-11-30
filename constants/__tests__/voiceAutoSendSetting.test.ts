import {
  DEFAULT_VOICE_AUTO_SEND_SECONDS,
  parseVoiceAutoSendSeconds,
  VOICE_AUTO_SEND_OPTIONS,
} from '@/constants/settings';
import { SETTINGS } from '@/constants/settingDefinitions';

describe('voice auto send setting', () => {
  it.each(VOICE_AUTO_SEND_OPTIONS.map((option) => [String(option), option]))(
    'parses the offered option %s',
    (raw, option) => {
      expect(parseVoiceAutoSendSeconds(raw)).toBe(option);
    }
  );

  it.each([[''], ['7'], ['abc'], ['2.0'], [null], [undefined]])(
    'falls back to the default for %p',
    (raw) => {
      expect(parseVoiceAutoSendSeconds(raw)).toBe(DEFAULT_VOICE_AUTO_SEND_SECONDS);
    }
  );

  it('defaults to two seconds', () => {
    expect(DEFAULT_VOICE_AUTO_SEND_SECONDS).toBe(2);
  });

  it.each(VOICE_AUTO_SEND_OPTIONS.map((option) => [option]))(
    'round-trips %p seconds through the setting',
    (option) => {
      const { parse, serialize } = SETTINGS.voiceAutoSendSeconds;
      expect(parse(serialize(option))).toBe(option);
    }
  );
});
