import { Button } from 'platework/src/components/Button';
import { ProgressIndicator } from 'platework/src/components/ProgressIndicator';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { LOGGY_FAILURE_POSE } from '@/components/LoggyPose';
import { ShareImportPanel } from '@/components/optical/ShareImportPanel';
import { ShareOutcomeView } from '@/components/optical/ShareOutcomeView';
import { localizeFoundationFood } from '@/data/foundationFoodCatalogue';
import {
  importShareEnvelope,
  type ShareImportRequest,
  type ShareImportResult,
} from '@/database/share/importShareEnvelope';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import type { IncomingOpenLink } from '@/hooks/useOpenLinkHandler';
import { useShareEdit } from '@/hooks/useShareEdit';
import { handleError } from '@/utils/handleError';
import { MusclogShareError } from '@/utils/share/shareEnvelope';
import { readShareLinkPayload } from '@/utils/share/shareLink';

import { FullScreenModal } from './FullScreenModal';
import { resolveShareImportPanel } from './shareImportPanels';
import {
  screenForEnvelope,
  screenForError,
  SHARE_LINK_FAILURE_KEYS,
  type ShareLinkScreen,
} from './shareLinkImportState';

interface ShareLinkImportModalProps {
  visible: boolean;
  onClose: () => void;
  incoming: IncomingOpenLink | null;
}

const ignoreDayReplace = () => undefined;

export function ShareLinkImportModal({ visible, onClose, incoming }: ShareLinkImportModalProps) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  const linkKey = incoming?.key;
  const [screen, setScreen] = useKeyedState<ShareLinkScreen>(
    () => ({ kind: 'reading' }),
    [linkKey]
  );
  const [saving, setSaving] = useKeyedState(() => false, [linkKey]);
  const [result, setResult] = useKeyedState<ShareImportResult | undefined>(
    () => undefined,
    [linkKey]
  );

  const shared = useShareEdit(screen.kind === 'ready' ? screen.envelope : null);

  useEffect(() => {
    if (!incoming) {
      return;
    }

    let cancelled = false;
    readShareLinkPayload(incoming.text, localizeFoundationFood).then(
      (envelope) => {
        if (!cancelled) {
          setScreen(screenForEnvelope(envelope));
        }
      },
      (error: unknown) => {
        if (!(error instanceof MusclogShareError)) {
          handleError(error, 'ShareLinkImportModal.read', { showSnackbar: false });
        }

        if (!cancelled) {
          setScreen(screenForError(error));
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [incoming, setScreen]);

  const handleSave = async (request: ShareImportRequest) => {
    setSaving(true);
    try {
      setResult(await importShareEnvelope(request));
    } catch (error) {
      handleError(error, 'ShareLinkImportModal.handleSave', {
        snackbarMessage: t('opticalTransfer.share.saveFailed'),
      });
    } finally {
      setSaving(false);
    }
  };

  const renderBody = () => {
    switch (screen.kind) {
      case 'reading':
        return <ProgressIndicator message={t('food.shareLink.reading')} />;

      case 'failed':
        return (
          <>
            <ShareOutcomeView
              message={t(SHARE_LINK_FAILURE_KEYS[screen.failure])}
              pose={LOGGY_FAILURE_POSE}
              title={t('food.shareLink.failedTitle')}
            />
            <Button
              label={t('common.close')}
              onPress={onClose}
              size="sm"
              variant="outline"
              width="full"
            />
          </>
        );

      case 'ready': {
        const panel = resolveShareImportPanel({
          envelope: shared.envelope ?? screen.envelope,
          localExerciseIds: shared.localExerciseIds,
          localFoodIds: shared.localFoodIds,
          onEditMealShare: shared.editMeal,
          onEditFoodShare: shared.editFood,
          onEditDayShare: shared.editDay,
          onEditShare: shared.edit,
          formatInteger,
          onRequestReplaceDay: ignoreDayReplace,
          onSave: (request) => void handleSave(request),
          result,
          t,
        });

        return (
          <ShareImportPanel
            actions={panel.actions}
            closeLabel={t('common.close')}
            isSaving={saving}
            onClose={onClose}
            preview={panel.preview}
            saved={panel.saved}
            savingMessage={panel.savingMessage}
          />
        );
      }
    }
  };

  return (
    <FullScreenModal onClose={onClose} title={t('food.shareLink.receiveTitle')} visible={visible}>
      <View className="gap-4 px-4 py-6">{renderBody()}</View>
    </FullScreenModal>
  );
}
