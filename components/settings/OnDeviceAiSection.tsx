import * as Device from 'expo-device';
import { Cpu } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import { AppleIntelligenceStatus } from '@/components/localModels/AppleIntelligenceStatus';
import { LocalModelCard } from '@/components/localModels/LocalModelCard';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { LOCAL_TEXT_MODEL } from '@/constants/localModels';
import { useLocalModel } from '@/hooks/useLocalModel';
import { useOnDeviceStatus } from '@/hooks/useOnDeviceStatus';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { localRouterStore, localTextModelStore } from '@/services/localModels/modelStore';
import { disableOnDeviceAi, enableOnDeviceAi, setOnDeviceEngine } from '@/services/onDeviceAiSetup';
import { evaluateLocalModelDevice } from '@/utils/localModels/deviceGate';
import {
  DEFAULT_LOCAL_MODEL_SELECTION,
  type LocalModelSelection,
} from '@/utils/localModels/install';
import { hasLocalAiOption } from '@/utils/onDeviceStatus';

/** The optional models are a single file: there is no photo part to choose. */
const OPTIONAL_MODEL_SELECTION: LocalModelSelection = { withProjector: false };

type OnDeviceAiSectionProps = {
  /** Musclog Iron or the free tier is on: they outrank AI on the phone. */
  hostedProviderActive: boolean;
};

/**
 * AI on this phone, in AI settings: the switch, which engine answers (Apple Intelligence or the
 * downloaded model), the download cards (the model, then the optional voice router and chat model)
 * and the notes that go with them. Shown only where
 * this phone has at least one way to run AI locally.
 */
export function OnDeviceAiSection({ hostedProviderActive }: OnDeviceAiSectionProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { useOnDeviceAi } = useSettings();
  const [optimistic, setOptimistic] = useState<{ base: boolean; value: boolean } | null>(null);
  const status = useOnDeviceStatus({ refresh: true });
  const [selection, setSelection] = useState<LocalModelSelection>(DEFAULT_LOCAL_MODEL_SELECTION);
  const mainModel = useLocalModel();
  const textModel = useLocalModel(localTextModelStore);
  const routerModel = useLocalModel(localRouterStore);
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
  // The same phones as the main model, so once that one is installed there is nothing to check.
  const showRouterModel = !usesApple && mainModel.state.kind === 'ready' && routerModel.supported;
  const note = { color: theme.colors.text.tertiary, fontSize: theme.typography.fontSize.xs };

  const handleToggle = (value: boolean) => {
    const next = { base: useOnDeviceAi, value };
    setOptimistic(next);
    const update = value ? enableOnDeviceAi(usesApple ? 'apple' : 'gguf') : disableOnDeviceAi();
    // A failed save is reported by the setup service; the switch goes back to the stored value.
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
              <View
                style={{
                  width: theme.size['8'],
                  height: theme.size['8'],
                  borderRadius: theme.borderRadius.full / 2,
                  backgroundColor: theme.colors.status.success20,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Cpu size={theme.iconSize.md} color={theme.colors.status.success} />
              </View>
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
            options={[
              { label: t('onDeviceAi.settings.engine.apple'), value: 'apple' },
              { label: t('onDeviceAi.settings.engine.model'), value: 'gguf' },
            ]}
          />
        </View>
      ) : null}

      {usesApple ? (
        <AppleIntelligenceStatus appleState={status.appleState} tone="note" className="px-1" />
      ) : (
        <LocalModelCard selection={selection} onSelectionChange={setSelection} allowDelete />
      )}

      {showRouterModel ? (
        <LocalModelCard
          store={localRouterStore}
          variant="router"
          selection={OPTIONAL_MODEL_SELECTION}
          allowDelete
        />
      ) : null}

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
