import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

const DEPENDENCIES = Object.keys(JSON.parse(read('package.json')).dependencies as object);

const NOT_SCANNED = new Set(['react-native']);

const KNOWN_MODAL_PACKAGES: Record<string, string> = {
  'react-native-gifted-chat':
    'ReactionPicker renders only when the chat is given a `reactions` prop',
  '@sentry/react-native':
    'the feedback form and the playground modal render only when the app asks',
};

const PRESENTS_RN_MODAL = [
  /import\s*(?:type\s*)?\{[^}]*\bModal\b[^}]*\}\s*from\s*['"]react-native['"]/,
  /\b(?:_reactNative|react_native_1|reactNative)\w*\.Modal\b/,
  /\{[^}]*\bModal\b[^}]*\}\s*=\s*require\(['"]react-native['"]\)/,
];

function javascriptFiles(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    if (name === 'node_modules' || name === '__tests__' || name === 'android' || name === 'ios') {
      return [];
    }

    const path = join(folder, name);
    if (statSync(path).isDirectory()) {
      return javascriptFiles(path);
    }

    return /\.(js|jsx)$/.test(name) && !/\.min\./.test(name) ? [path] : [];
  });
}

function packagesPresentingAModal(): string[] {
  return DEPENDENCIES.filter((name) => {
    const folder = join(ROOT, 'node_modules', name);
    if (NOT_SCANNED.has(name) || !existsSync(folder)) {
      return false;
    }

    return javascriptFiles(folder).some((file) => {
      const source = readFileSync(file, 'utf8');

      return source.includes('Modal') && PRESENTS_RN_MODAL.some((pattern) => pattern.test(source));
    });
  });
}

jest.setTimeout(60_000);

describe('dependencies that present a React Native modal', () => {
  it('are all known, because the orphan guard dismisses a modal it was not told about', () => {
    expect(packagesPresentingAModal().sort()).toEqual(Object.keys(KNOWN_MODAL_PACKAGES).sort());
  });

  it('are never switched on by the app', () => {
    const files = [
      'sentry-init.ts',
      'hooks/useChatMessages.ts',
      'components/modals/CoachModal.tsx',
    ];
    const source = files.map(read).join('\n');

    expect(source).not.toMatch(/\breactions\s*[=:]/);
    expect(source).not.toMatch(
      /feedbackIntegration|showFeedbackWidget|FeedbackWidget|FeedbackForm|Playground/
    );
  });
});
