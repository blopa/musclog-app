import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { resolveShareImportPanel } from '@/components/modals/shareImportPanels';
import { ShareImportPanel } from '@/components/optical/ShareImportPanel';
import {
  importShareEnvelope,
  type ShareImportRequest,
  type ShareImportResult,
} from '@/database/share/importShareEnvelope';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useShareEdit } from '@/hooks/useShareEdit';
import { handleError } from '@/utils/handleError';
import type { NutritionDayShareEnvelope } from '@/utils/share/shareEnvelope';

type DayShareFixtureModalProps = {
  envelope: NutritionDayShareEnvelope | null;
  onClose: () => void;
};

/** A day is only received through the camera, so this stands in for that screen. */
export default function DayShareFixtureModal({ envelope, onClose }: DayShareFixtureModalProps) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const shared = useShareEdit(envelope);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<ShareImportResult>();

  if (!shared.envelope) {
    return null;
  }

  const save = async (request: ShareImportRequest) => {
    setSaving(true);
    try {
      setResult(await importShareEnvelope(request));
    } catch (error) {
      handleError(error, 'DayShareFixtureModal.save');
    } finally {
      setSaving(false);
    }
  };

  const panel = resolveShareImportPanel({
    envelope: shared.envelope,
    formatInteger,
    localFoodIds: shared.localFoodIds,
    onEditDayShare: shared.editDay,
    onEditShare: shared.edit,
    onRequestReplaceDay: () => undefined,
    onSave: (request) => void save(request),
    result,
    t,
  });

  return (
    <FullScreenModal visible onClose={onClose} title={t('opticalTransfer.share.receiveTitle')}>
      <View className="gap-4 px-4 py-6">
        <ShareImportPanel
          actions={panel.actions}
          closeLabel={t('common.close')}
          isSaving={saving}
          onClose={onClose}
          preview={panel.preview}
          saved={panel.saved}
          savingMessage={panel.savingMessage}
        />
      </View>
    </FullScreenModal>
  );
}
