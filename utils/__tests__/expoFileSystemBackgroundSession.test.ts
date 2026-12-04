import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

const LEGACY_MODULE = 'node_modules/expo-file-system/ios/Legacy/FileSystemLegacyModule.swift';
const DOWNLOAD_TASK = 'node_modules/expo-file-system/ios/FileSystemDownloadTask.swift';
const SESSION_HANDLER =
  'node_modules/expo-file-system/ios/Legacy/FileSystemBackgroundSessionHandler.swift';
const SUBSCRIBER_REPOSITORY =
  'node_modules/expo-modules-core/ios/AppDelegates/ExpoAppDelegateSubscriberRepository.swift';
const REPOSITORY = 'ExpoAppDelegateSubscriberRepository';

describe('expo-file-system background session lookup on iOS', () => {
  it('the background session getter reads the handler without the main-actor repository', () => {
    const swift = read(LEGACY_MODULE);
    const start = swift.indexOf('private lazy var backgroundSession');
    const getter = swift.slice(start, swift.indexOf('private lazy var foregroundSession', start));

    expect(start).toBeGreaterThan(-1);
    expect(getter).toContain('FileSystemBackgroundSessionHandler.current');
    expect(getter).not.toContain(REPOSITORY);
  });

  it('download tasks never look the handler up in the main-actor repository', () => {
    const swift = read(DOWNLOAD_TASK);

    expect(swift).toContain('FileSystemBackgroundSessionHandler.current');
    expect(swift).not.toContain(REPOSITORY);
  });

  it('the legacy module keeps its one repository lookup inside a main-actor task', () => {
    const swift = read(LEGACY_MODULE);
    const lookup = swift.indexOf(`${REPOSITORY}.`);

    expect(swift.split(`${REPOSITORY}.`)).toHaveLength(2);
    expect(swift.slice(lookup - 150, lookup)).toContain('Task { @MainActor in');
  });

  it('the handler records itself when Expo registers it at launch', () => {
    const handler = read(SESSION_HANDLER);
    const hook = handler.indexOf('public func subscriberDidRegister()');

    expect(hook).toBeGreaterThan(-1);
    expect(handler.slice(hook, hook + 200)).toContain('Self._current = self');
    expect(read(SUBSCRIBER_REPOSITORY)).toContain('subscriber.subscriberDidRegister?()');
  });
});
