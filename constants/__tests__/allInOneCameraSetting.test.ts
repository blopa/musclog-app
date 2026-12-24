import { REGISTERED_SETTINGS } from '../../context/settingsDefaults';
import { defaultSettings, SETTINGS } from '../settingDefinitions';

describe('all-in-one camera setting', () => {
  it('is stored under its own key and is off by default', () => {
    expect(SETTINGS.allInOneCamera.type).toBe('all_in_one_camera');
    expect(SETTINGS.allInOneCamera.defaultValue).toBe(false);
  });

  it('parses the stored strings like other boolean settings', () => {
    const def = SETTINGS.allInOneCamera;
    expect(def.parse('true')).toBe(true);
    expect(def.parse('false')).toBe(false);
  });

  it('round-trips through its serializer', () => {
    const def = SETTINGS.allInOneCamera;
    expect(def.parse(def.serialize(true))).toBe(true);
    expect(def.parse(def.serialize(false))).toBe(false);
  });

  it('is a registered context setting that defaults to off', () => {
    expect(REGISTERED_SETTINGS).toContain('allInOneCamera');
    expect(defaultSettings(REGISTERED_SETTINGS).allInOneCamera).toBe(false);
  });
});
