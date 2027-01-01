import { Cpu } from 'lucide-react-native';
import { IconBadge } from 'platework/src/components/IconBadge';
import { ListRow } from 'platework/src/components/ListRow';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useThinkingLevelChange } from '@/components/ai/useThinkingLevelChange';
import { BottomPopUp } from '@/components/BottomPopUp';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import type { AiProviderKind } from '@/constants/ai';
import { THINKING_LEVEL_COPY } from '@/constants/settingChoices';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { THINKING_LEVELS, type ThinkingLevel } from '@/utils/aiThinkingLevel';

type ThinkingLevelPickerProps = {
  value: ThinkingLevel;
  onChange: (level: ThinkingLevel) => void;
  provider: AiProviderKind | null;
  parentVisible?: boolean;
};

const IRON_NOTE_KEYS: Record<ThinkingLevel, string | null> = {
  off: null,
  medium: 'settings.aiSettings.thinkingLevel.ironNote.medium',
  high: 'settings.aiSettings.thinkingLevel.ironNote.high',
  tokenmaxxing: 'settings.aiSettings.thinkingLevel.ironNote.tokenmaxxing',
};

const CONFIRM_HIGH = {
  title: 'settings.aiSettings.thinkingLevel.confirmHigh.title',
  message: 'settings.aiSettings.thinkingLevel.confirmHigh.message',
  confirm: 'settings.aiSettings.thinkingLevel.confirmHigh.confirm',
};
const CONFIRM_TOKENMAXXING = {
  title: 'settings.aiSettings.thinkingLevel.confirmTokenmaxxing.title',
  message: 'settings.aiSettings.thinkingLevel.confirmTokenmaxxing.message',
  confirm: 'settings.aiSettings.thinkingLevel.confirmTokenmaxxing.confirm',
};

export function ThinkingLevelPicker({
  value,
  onChange,
  provider,
  parentVisible = true,
}: ThinkingLevelPickerProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [sheetOpen, setSheetOpen] = useSubModalVisibility(parentVisible);
  const { allowed, pending, request, cancel, confirm } = useThinkingLevelChange({
    value,
    provider,
    onChange,
    authPrompt: t('settings.aiSettings.thinkingLevel.confirmTokenmaxxing.authPrompt'),
    parentVisible,
  });

  const describe = (level: ThinkingLevel) => {
    const parts = [t(THINKING_LEVEL_COPY[level].descriptionKey)];
    const ironKey = IRON_NOTE_KEYS[level];

    if (provider === 'hosted' && ironKey) {
      parts.push(t(ironKey));
    }

    return parts.join(' ');
  };

  let subtitle = describe(value);

  if (!allowed) {
    subtitle = t('settings.aiSettings.thinkingLevel.freeTierNote');
  } else if (provider === 'on-device') {
    subtitle = `${subtitle} ${t('settings.aiSettings.thinkingLevel.onDeviceNote')}`;
  }

  const pick = (level: ThinkingLevel) => {
    setSheetOpen(false);
    request(level);
  };

  const confirmCopy = pending?.auth ? CONFIRM_TOKENMAXXING : CONFIRM_HIGH;

  let panel = null;

  if (sheetOpen) {
    panel = (
      <BottomPopUp
        visible
        onClose={() => setSheetOpen(false)}
        title={t('settings.aiSettings.thinkingLevel.label')}
      >
        <View className="gap-2 pb-4">
          {THINKING_LEVELS.map((level) => (
            <ListRow
              key={level}
              variant="card"
              title={t(THINKING_LEVEL_COPY[level].labelKey)}
              subtitle={describe(level)}
              selected={level === value}
              onPress={() => pick(level)}
              testID={`thinking-level-${level}`}
            />
          ))}
        </View>
      </BottomPopUp>
    );
  } else if (pending) {
    panel = (
      <ConfirmationModal
        visible
        scrollable
        onClose={cancel}
        onConfirm={confirm}
        title={t(confirmCopy.title)}
        message={t(confirmCopy.message)}
        confirmLabel={t(confirmCopy.confirm)}
        variant="primary"
      />
    );
  }

  return (
    <View style={{ opacity: allowed ? 1 : 0.5 }}>
      <ListRow
        variant="card"
        title={t('settings.aiSettings.thinkingLevel.label')}
        subtitle={subtitle}
        value={t(THINKING_LEVEL_COPY[value].labelKey)}
        disabled={!allowed}
        onPress={() => setSheetOpen(true)}
        testID="thinking-level-row"
        leading={
          <IconBadge
            icon={Cpu}
            color={theme.colors.status.indigo}
            backgroundColor={theme.colors.tint.indigo10}
            tone="lilac"
          />
        }
      />
      {panel}
    </View>
  );
}
