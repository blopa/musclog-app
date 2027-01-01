import * as Device from 'expo-device';
import { Cpu } from 'lucide-react-native';
import { IconBadge } from 'platework/src/components/IconBadge';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import { AppleIntelligenceStatus } from '@/components/localModels/AppleIntelligenceStatus';
import { LocalModelCard } from '@/components/localModels/LocalModelCard';
import { useSmartRoutingAddOn } from '@/components/localModels/useSmartRoutingAddOn';
import { LOCAL_TEXT_MODEL } from '@/constants/localModels';
import { ON_DEVICE_ENGINE_COPY } from '@/constants/settingChoices';
import { useLocalModel } from '@/hooks/useLocalModel';
import { useOnDeviceStatus } from '@/hooks/useOnDeviceStatus';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { localTextModelStore } from '@/services/localModels/modelStore';
import { disableOnDeviceAi, enableOnDeviceAi, setOnDeviceEngine } from '@/services/onDeviceAiSetup';
import { evaluateLocalModelDevice } from '@/utils/localModels/deviceGate';
import {
  DEFAULT_LOCAL_MODEL_SELECTION,
  type LocalModelSelection,
} from '@/utils/localModels/install';
import { hasLocalAiOption } from '@/utils/onDeviceStatus';

const OPTIONAL_MODEL_SELECTION: LocalModelSelection = { withProjector: false };

type OnDeviceAiSectionProps = {
  hostedProviderActive: boolean;
};

export function OnDeviceAiSection({ hostedProviderActive }: OnDeviceAiSectionProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { useOnDeviceAi } = useSettings();
  const [optimistic, setOptimistic] = useState<{ base: boolean; value: boolean } | null>(null);
  const status = useOnDeviceStatus({ refresh: true });
  const [selection, setSelection] = useState<LocalModelSelection>(DEFAULT_LOCAL_MODEL_SELECTION);
  const mainModel = useLocalModel();
  const textModel = useLocalModel(localTextModelStore);
  const smartRouting = useSmartRoutingAddOn();
  const enabled =
    optimistic && optimistic.base === useOnDeviceAi ? optimistic.value : useOnDeviceAi;

  if (!hasLocalAiOption(status)) {
    return null;
  }

  const bothEngines = status.options.apple && status.options.model;
  const usesApple = status.engine === 'apple';
  const textModelInstalled = textModel.state.kind !== 'notInstalled';
  const showTextModel =
    !usesApple &&
    mainModel.state.kind === 'ready' &&
    textModel.supported &&
    (textModelInstalled ||
      evaluateLocalModelDevice({
        platform: Platform.OS,
        totalMemoryBytes: Device.totalMemory,
        cpuArchitectures: Device.supportedCpuArchitectures,
        minRamBytes: LOCAL_TEXT_MODEL.minRamBytes,
      }).ok);
  const note = { color: theme.colors.text.tertiary, fontSize: theme.typography.fontSize.xs };

  const handleToggle = (value: boolean) => {
    const next = { base: useOnDeviceAi, value };
    setOptimistic(next);
    const update = value ? enableOnDeviceAi(usesApple ? 'apple' : 'gguf') : disableOnDeviceAi();
    void update.then((ok) => {
      if (!ok) {
        setOptimistic((prev) => (prev === next ? null : prev));
      }
    });
  };

  return (
    <View className="gap-3">
      <Text className="px-5 text-xs font-semibold" style={{ color: theme.colors.accent.primary }}>
        {t('onDeviceAi.settings.sectionTitle')}
      </Text>

      <ToggleInput
        items={[
          {
            key: 'use-on-device-ai',
            label: t('onDeviceAi.settings.toggle'),
            subtitle: t('onDeviceAi.settings.toggleSubtitle'),
            value: enabled,
            onValueChange: handleToggle,
            icon: (
              <IconBadge
                icon={Cpu}
                color={theme.colors.status.success}
                backgroundColor={theme.colors.tint.success20}
              />
            ),
          },
        ]}
      />

      {bothEngines ? (
        <View className="gap-2 px-1">
          <Text
            style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
          >
            {t('onDeviceAi.settings.engineLabel')}
          </Text>
          <SegmentedControl
            variant="pill"
            fullWidth
            value={status.engine}
            onValueChange={(value) => void setOnDeviceEngine(value === 'apple' ? 'apple' : 'gguf')}
            options={(['apple', 'gguf'] as const).map((value) => ({
              label: t(ON_DEVICE_ENGINE_COPY[value].labelKey),
              value,
            }))}
          />
        </View>
      ) : null}

      {usesApple ? (
        <AppleIntelligenceStatus appleState={status.appleState} tone="note" className="px-1" />
      ) : (
        <LocalModelCard
          selection={selection}
          onSelectionChange={setSelection}
          smartRouting={smartRouting}
          allowDelete
        />
      )}

      {showTextModel ? (
        <LocalModelCard
          store={localTextModelStore}
          variant="text"
          selection={OPTIONAL_MODEL_SELECTION}
          allowDelete
        />
      ) : null}

      {enabled && hostedProviderActive ? (
        <Text className="px-5" style={note}>
          {t('onDeviceAi.settings.priorityNote')}
        </Text>
      ) : null}

      <Text className="px-5" style={note}>
        {t('onDeviceAi.settings.privacyNote')}
      </Text>
    </View>
  );
}
