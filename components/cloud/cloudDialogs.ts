import type { TFunction } from 'i18next';

import { providerName } from '@/components/cloud/cloudCopy';
import type { ConfirmationModalVariant } from '@/components/modals/ConfirmationModal';
import type { CloudAssistant, CloudPhone } from '@/utils/cloud/apiContract';

export type CloudDialog =
  | { name: 'consent' }
  | { name: 'removePhone'; phone: CloudPhone }
  | { name: 'disconnect'; assistant: CloudAssistant }
  | { name: 'removeSignIn'; method: string }
  | { name: 'turnOff' }
  | { name: 'delete' };

interface DialogCopy {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  variant: ConfirmationModalVariant;
}

const CONSENT_PARAGRAPHS = [
  'cloud.consent.uploaded',
  'cloud.consent.cycle',
  'cloud.consent.health',
  'cloud.consent.merge',
  'cloud.consent.adults',
];

export function cloudDialogCopy(t: TFunction, dialog: CloudDialog): DialogCopy {
  const cancelLabel = t('common.cancel');

  switch (dialog.name) {
    case 'consent':
      return {
        title: t('cloud.consent.title'),
        message: CONSENT_PARAGRAPHS.map((key) => t(key)).join('\n\n'),
        confirmLabel: t('cloud.consent.confirm'),
        cancelLabel: t('cloud.consent.cancel'),
        variant: 'primary',
      };
    case 'removePhone':
      return {
        title: t('cloud.phones.removeTitle', { phone: dialog.phone.label }),
        message: t('cloud.phones.removeBody'),
        confirmLabel: t('cloud.phones.remove'),
        cancelLabel,
        variant: 'destructive',
      };
    case 'disconnect':
      return {
        title: t('cloud.assistants.disconnectTitle', { assistant: dialog.assistant.name }),
        message: t('cloud.assistants.disconnectBody'),
        confirmLabel: t('cloud.assistants.disconnect'),
        cancelLabel,
        variant: 'destructive',
      };
    case 'removeSignIn':
      return {
        title: t('cloud.signIn.removeTitle', { provider: providerName(dialog.method) }),
        message: t('cloud.signIn.removeBody'),
        confirmLabel: t('cloud.signIn.remove'),
        cancelLabel,
        variant: 'destructive',
      };
    case 'turnOff':
      return {
        title: t('cloud.turnOff.title'),
        message: t('cloud.turnOff.body'),
        confirmLabel: t('cloud.turnOff.confirm'),
        cancelLabel,
        variant: 'primary',
      };
    case 'delete':
      return {
        title: t('cloud.delete.title'),
        message: t('cloud.delete.body'),
        confirmLabel: t('cloud.delete.confirm'),
        cancelLabel,
        variant: 'destructive',
      };
  }
}
