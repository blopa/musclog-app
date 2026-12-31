import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', '..', '..');
const LOCALES_DIR = join(ROOT, 'lang', 'locales');
const DELETE_PAGE = 'https://cloud.musclog.app/delete-account';

const locales = readdirSync(LOCALES_DIR).filter((name) =>
  statSync(join(LOCALES_DIR, name)).isDirectory()
);

interface CloudSection {
  title: string;
  items?: string[];
  [content: `content${number}`]: string;
}

interface WebsiteCopy {
  website: {
    privacy: { lastUpdated: string; sections: { collecting: { cloud: CloudSection } } };
    terms: { lastUpdated: string; sections: { cloud: CloudSection } };
    faq: { cloud: { question: string; answer: string } };
  };
}

const load = (locale: string) =>
  (JSON.parse(readFileSync(join(LOCALES_DIR, locale, 'website.json'), 'utf8')) as WebsiteCopy)
    .website;

const page = (name: string) =>
  readFileSync(join(ROOT, 'app', '(website)', '[locale]', `${name}.web.tsx`), 'utf8');

const contentKeys = (section: CloudSection) =>
  Object.keys(section).filter((key) => key.startsWith('content'));

describe('Musclog Cloud in the privacy policy and the terms', () => {
  it.each(locales)('%s says the same as English, without a gap', (locale) => {
    const english = load('en-us');
    const { privacy, terms, faq } = load(locale);
    const policy = privacy.sections.collecting.cloud;
    const agreement = terms.sections.cloud;

    expect(contentKeys(policy)).toEqual(contentKeys(english.privacy.sections.collecting.cloud));
    expect(contentKeys(agreement)).toEqual(contentKeys(english.terms.sections.cloud));
    expect(policy.items).toHaveLength(english.privacy.sections.collecting.cloud.items!.length);

    for (const text of [
      ...Object.values(policy).flat(),
      ...Object.values(agreement).flat(),
      faq.cloud.question,
      faq.cloud.answer,
    ]) {
      expect(String(text).trim()).not.toBe('');
    }

    expect(policy.title).toBe('Musclog Cloud');
    expect(agreement.title).toBe('Musclog Cloud');
  });

  it.each(locales)('%s names who can get the data, where it is and how to delete it', (locale) => {
    const policy = load(locale).privacy.sections.collecting.cloud;

    expect(policy.items!.join(' ')).toEqual(expect.stringMatching(/Google.*Apple/s));
    expect(policy.content2).toContain('Cloudflare');
    expect(policy.content3).toEqual(expect.stringMatching(/OpenAI.*Anthropic/s));
    expect(policy.content4).toContain(DELETE_PAGE);
    expect(policy.content4.match(/30/g)?.length).toBeGreaterThanOrEqual(2);
    expect(load(locale).terms.sections.cloud.content5).toContain('30');
  });

  it.each([
    ['privacy', 'sections.collecting.cloud', load('en-us').privacy.sections.collecting.cloud],
    ['terms', 'sections.cloud', load('en-us').terms.sections.cloud],
  ] as const)('the %s page shows every paragraph', (name, prefix, section) => {
    const source = page(name);

    for (const key of Object.keys(section)) {
      expect(source).toContain(`${prefix}.${key}`);
    }
  });

  it.each(locales)(
    '%s names it elsewhere only where a build without it shows nothing',
    (locale) => {
      const { privacy, terms, faq, ...shown } = load(locale);
      const { cloud: faqEntry, ...publicFaq } = faq;
      const { cloud: premiumSection, ...publicPremium } = (
        JSON.parse(readFileSync(join(LOCALES_DIR, locale, 'websitePremium.json'), 'utf8')) as {
          websitePremium: { cloud: CloudSection };
        }
      ).websitePremium;

      expect(JSON.stringify([shown, publicFaq, publicPremium])).not.toContain('Musclog Cloud');
    }
  );

  it('the coach does not mention it in the app help that ships in every build', () => {
    expect(readFileSync(join(ROOT, 'data', 'coachAppHelp.json'), 'utf8')).not.toContain(
      'Musclog Cloud'
    );
  });

  it.each(['faq', 'premium'])('the %s page advertises it only in a build that has it', (name) => {
    expect(page(name)).toContain('cloudBaseUrl() === null');
  });

  it('the address in the policy is the page the Worker serves', () => {
    const app = join(ROOT, 'services', 'cloud-worker', 'src', 'app.ts');

    expect(existsSync(app)).toBe(true);
    expect(readFileSync(app, 'utf8')).toContain(new URL(DELETE_PAGE).pathname);
  });
});
