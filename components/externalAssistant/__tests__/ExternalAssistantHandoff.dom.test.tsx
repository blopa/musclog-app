import { render, screen } from '@testing-library/react';

import { ExternalAssistantHandoff } from '@/components/externalAssistant/ExternalAssistantHandoff';
import type {
  ExternalHandoffCopy,
  useExternalAssistantImport,
} from '@/hooks/useExternalAssistantImport';

const PHONE_360_ROW_WIDTH = 328;

let mockLocale = 'en-us';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key = '') => {
      const { common } = require(`@/lang/locales/${mockLocale}/common.json`);

      return common.externalAssistant[key.replace('common.externalAssistant.', '')] ?? key;
    },
  }),
}));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('lucide-react-native', () => ({
  ClipboardPaste: () => null,
  Copy: () => null,
  FileUp: () => null,
  Share2: () => null,
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));
jest.mock('platework/src/hooks/useMeasuredWidth', () => ({
  useMeasuredWidth: () => ({ width: PHONE_360_ROW_WIDTH, fontScale: 1, onLayout: jest.fn() }),
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, width }: { label: string; width: string }) => (
    <button data-width={width}>{label}</button>
  ),
}));

const copy = {
  steps: [],
  copy: 'common.externalAssistant.copy',
  share: 'common.externalAssistant.share',
} as unknown as ExternalHandoffCopy;

const handoff = {} as ReturnType<typeof useExternalAssistantImport>;

describe('ExternalAssistantHandoff on a 360px phone', () => {
  it.each([
    ['en-us', 'flex-1', 'Copy', 'Share'],
    ['de-de', 'flex-1', 'Kopieren', 'Teilen'],
    ['pt-br', 'full', 'Copiar', 'Compartilhar'],
    ['pl-pl', 'full', 'Kopiuj', 'Udostępnij'],
    ['ru-ru', 'full', 'Копировать', 'Поделиться'],
  ])('sizes Copy and Share so no word breaks in %s (%s)', (locale, width, first, second) => {
    mockLocale = locale;
    render(<ExternalAssistantHandoff copy={copy} handoff={handoff} />);

    for (const name of [first, second]) {
      expect(screen.getByRole('button', { name }).getAttribute('data-width')).toBe(width);
    }
  });
});
