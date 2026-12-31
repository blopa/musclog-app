import fs from 'fs';
import path from 'path';

import appJson from '../../app.json';
import websiteRoutes from '../../components/website/websiteRoutes.json';
import { LINK_REDIRECT } from '../cloud/apiContract';
import { OPEN_LINK_PATH, OPEN_LINK_SCHEME } from '../openLink';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');
const expo = appJson.expo as any;
const CLOUD_LINK_PATH = new URL(LINK_REDIRECT).pathname;

describe('open link configuration', () => {
  it('uses the scheme the widgets already use', () => {
    expect(OPEN_LINK_SCHEME).toBe(expo.scheme);
  });

  it('claims exactly the two https paths on Android, and verifies it', () => {
    const filters = expo.android.intentFilters;

    expect(filters).toHaveLength(1);
    expect(filters[0]).toMatchObject({ action: 'VIEW', autoVerify: true });
    expect(filters[0].category).toEqual(expect.arrayContaining(['BROWSABLE', 'DEFAULT']));
    expect(filters[0].data).toEqual(
      [OPEN_LINK_PATH, CLOUD_LINK_PATH].map((path) => ({
        scheme: 'https',
        host: 'musclog.app',
        path,
      }))
    );
  });

  it('associates only the musclog.app domain on iOS', () => {
    expect(expo.ios.associatedDomains).toEqual([
      'applinks:musclog.app',
      'webcredentials:musclog.app',
    ]);
  });
});

describe('app link verification files', () => {
  const assetLinks = JSON.parse(read('public/.well-known/assetlinks.json'));
  const aasa = JSON.parse(read('public/.well-known/apple-app-site-association'));

  it('names the Android package the manifest is built for', () => {
    expect(assetLinks).toHaveLength(1);
    expect(assetLinks[0].relation).toEqual(['delegate_permission/common.handle_all_urls']);
    expect(assetLinks[0].target).toMatchObject({
      namespace: 'android_app',
      package_name: expo.android.package,
    });
    expect(assetLinks[0].target.sha256_cert_fingerprints.length).toBeGreaterThan(0);
  });

  // A fingerprint is a hash of the PUBLIC certificate, so it belongs in this public file. A
  // placeholder (or a typo) means Android never verifies the link and every tap lands on the web page.
  it('lists real SHA-256 certificate fingerprints, not placeholders', () => {
    const fingerprints: string[] = assetLinks[0].target.sha256_cert_fingerprints;

    for (const fingerprint of fingerprints) {
      expect(fingerprint).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
    }

    expect(new Set(fingerprints).size).toBe(fingerprints.length);
  });

  it('names the iOS bundle id and claims only the two paths', () => {
    expect(aasa.applinks.details).toHaveLength(1);
    expect(aasa.applinks.details[0].appIDs).toHaveLength(1);
    expect(aasa.applinks.details[0].appIDs[0].endsWith(`.${expo.ios.bundleIdentifier}`)).toBe(true);
    expect(aasa.applinks.details[0].components).toEqual([
      { '/': OPEN_LINK_PATH },
      { '/': CLOUD_LINK_PATH },
    ]);
    expect(aasa.webcredentials.apps).toEqual(aasa.applinks.details[0].appIDs);
  });

  it('is copied into dist by the deploy workflow because it sits in a dot-folder', () => {
    expect(read('.github/workflows/deploy-website.yml')).toContain(
      'cp -rL public/.well-known/. dist/.well-known/'
    );
  });

  it('is served as application/json from the extensionless path in public/_headers', () => {
    expect(read('public/_headers')).toMatch(
      /\/\.well-known\/apple-app-site-association\n {2}Content-Type: application\/json\n/
    );
  });
});

describe('the sign-in return page', () => {
  const page = read(`public${CLOUD_LINK_PATH}.html`);

  it('never hands the sign-in on to another app', () => {
    expect(page).not.toContain(`${OPEN_LINK_SCHEME}:`);
    expect(page).not.toMatch(/location\.(assign|href|replace)|http-equiv="refresh"/);
  });
});

describe('the /open page', () => {
  it('is a noindex route, so the generated robots.txt disallows it', () => {
    expect(websiteRoutes.open).toEqual({
      path: OPEN_LINK_PATH,
      robots: expect.stringContaining('noindex'),
      locales: 'none',
    });
    expect(read('public/robots.txt')).toContain(`Disallow: ${OPEN_LINK_PATH}\n`);
  });

  it('has a native stub next to the web page', () => {
    expect(fs.existsSync(path.join(root, 'app/(website)/open.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'app/(website)/open.web.tsx'))).toBe(true);
  });
});
