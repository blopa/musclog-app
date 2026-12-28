import { VOICE_ROUTER_MODEL } from '@/constants/localModels';
import notices from '@/data/thirdPartyNotices.json';

describe('third-party notices', () => {
  it('gives every entry an id, name, license and https licence link', () => {
    for (const notice of notices) {
      expect(notice.id).toEqual(expect.any(String));
      expect(notice.name).toEqual(expect.any(String));
      expect(notice.license).toEqual(expect.any(String));
      expect(notice.licenseUrl).toMatch(/^https:\/\//);
    }
  });

  it('has unique ids', () => {
    const ids = notices.map((notice) => notice.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('credits the voice router encoder under its MIT licence', () => {
    const encoder = notices.find((notice) => notice.id === 'multilingual-e5-small');
    expect(encoder?.license).toBe('MIT');
    expect(encoder?.projectUrl).toBe(VOICE_ROUTER_MODEL.modelCardUrl);
    expect(encoder?.text?.startsWith('Permission is hereby granted')).toBe(true);
  });

  it('credits the Canadian Nutrient File and says the built-in copy is rounded', () => {
    const cnf = notices.find((notice) => notice.id === 'canadian-nutrient-file');
    expect(cnf?.license).toBe('Open Government Licence - Canada');
    expect(cnf?.copyright).toContain('Open Government Licence - Canada');
    expect(cnf?.copyright).toContain('rounded to 3 significant digits');
  });

  it('carries the MIT permission text for llama.rn', () => {
    const llama = notices.find((notice) => notice.id === 'llama-rn');
    expect(llama?.text?.startsWith('Permission is hereby granted')).toBe(true);
  });
});
