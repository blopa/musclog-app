import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

const ROOT = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

const SWIFT = read('modules/modal-orphan/ios/ModalOrphanModule.swift');
const MODULE_CONFIG = JSON.parse(read('modules/modal-orphan/expo-module.config.json'));
const PODSPEC = read('modules/modal-orphan/ios/ModalOrphan.podspec');
const MODULE_INDEX = read('modules/modal-orphan/index.ts');

const MODAL_CONTROLLER_HEADER =
  'node_modules/react-native/React/Fabric/Mounting/ComponentViews/Modal/RCTFabricModalHostViewController.h';

const RN_MODAL_IMPORTERS = [
  'components/theme/Modal.ios.tsx',
  'components/theme/Modal.tsx',
  'components/theme/Modal.web.tsx',
];

const SOURCE_FOLDERS = ['app', 'components', 'context', 'hooks', 'services', 'utils', 'widgets'];

function sourceFiles(folder: string): string[] {
  const absolute = join(ROOT, folder);
  if (!existsSync(absolute)) {
    return [];
  }

  return readdirSync(absolute).flatMap((name) => {
    const path = join(absolute, name);
    if (name === 'node_modules' || name === '__tests__') {
      return [];
    }

    if (statSync(path).isDirectory()) {
      return sourceFiles(relative(ROOT, path));
    }

    return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) ? [relative(ROOT, path)] : [];
  });
}

describe('the modal orphan module', () => {
  it('looks for the controller class React Native presents modals with', () => {
    const header = read(MODAL_CONTROLLER_HEADER);

    expect(header).toContain('@interface RCTFabricModalHostViewController');
    expect(SWIFT).toContain('"RCTFabricModalHostViewController"');
  });

  it('is one iOS module whose names agree in Swift, config, podspec and JS', () => {
    expect(MODULE_CONFIG.platforms).toEqual(['ios']);
    expect(MODULE_CONFIG.ios.modules).toEqual(['ModalOrphanModule']);
    expect(SWIFT).toContain('public class ModalOrphanModule: Module');
    expect(SWIFT).toContain('Name("ModalOrphan")');
    expect(PODSPEC).toContain("s.name           = 'ModalOrphan'");
    expect(MODULE_INDEX).toContain(
      "requireOptionalNativeModule<ModalOrphanNativeModule>('ModalOrphan')"
    );
  });

  it('exposes the two functions the JS type names, and nothing else', () => {
    const functions = [...SWIFT.matchAll(/AsyncFunction\("(\w+)"\)/g)].map((match) => match[1]);

    expect(functions.sort()).toEqual(['dismissOrphan', 'findOrphan']);
    expect(MODULE_INDEX).toContain('findOrphan(): Promise<OrphanedModal | null>');
    expect(MODULE_INDEX).toContain('dismissOrphan(id: string): Promise<OrphanDismissal>');
  });

  it('answers a dismissal with exactly the three outcomes the JS type names', () => {
    const answers = [...SWIFT.matchAll(/promise\.resolve\("(\w+)"\)/g)].map((match) => match[1]);
    const ternary = SWIFT.match(/\? "(\w+)" : "(\w+)"/)!.slice(1);

    expect([...new Set([...answers, ...ternary])].sort()).toEqual(['blocked', 'dismissed', 'gone']);
    expect(MODULE_INDEX).toContain("'dismissed' | 'gone' | 'blocked'");
  });

  it('only dismisses what it found itself, once it has settled', () => {
    expect(SWIFT).toContain('orphan.orphanId == id');
    expect(SWIFT).toContain('.foregroundActive');
    expect(SWIFT).toContain('controller.transitionCoordinator == nil');
  });
});

describe('what the self-heal relies on', () => {
  it('has every React Native modal in the app counted by the presented-modals tracker', () => {
    const importers = SOURCE_FOLDERS.flatMap(sourceFiles).filter((file) =>
      /import\s*(?:type\s*)?\{[^}]*\bModal\b[^}]*\}\s*from\s*'react-native'/.test(read(file))
    );

    expect(importers.sort()).toEqual([...RN_MODAL_IMPORTERS].sort());
  });

  it('counts the one iOS path that presents a React Native modal', () => {
    expect(read('components/theme/Modal.ios.tsx')).toContain('useModalPresentationWatchdog(');
  });
});
