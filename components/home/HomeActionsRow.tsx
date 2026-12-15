import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ActionButton } from '@/components/ActionButton';
import { HOME_ACTIONS, reconcileHomeActions } from '@/components/home/homeActions';
import { HOME_ACTIONS_PER_ROW, type HomeActionKey } from '@/constants/homeActions';
import { useAvailableHomeActions } from '@/hooks/useAvailableHomeActions';
import { useSettings } from '@/hooks/useSettings';
import type { ToneName } from '@/utils/skin';

const SKIN_TONES: ToneName[] = ['primary', 'cyan', 'pink', 'orange'];

type HomeActionsRowProps = {
  selected: readonly HomeActionKey[];
  onActionPress: (key: HomeActionKey) => void;
};

export function HomeActionsRow({ onActionPress, selected }: HomeActionsRowProps) {
  const { t } = useTranslation();
  const available = useAvailableHomeActions();
  const { trackingFocus } = useSettings();

  const actions = useMemo(
    () => reconcileHomeActions(selected, available, trackingFocus),
    [selected, available, trackingFocus]
  );

  return (
    <View className="mx-4 mb-4 flex-row flex-wrap justify-between gap-y-2">
      {actions.map((key, index) => {
        const config = HOME_ACTIONS[key];

        return (
          <View key={key} style={{ flexBasis: `${100 / HOME_ACTIONS_PER_ROW - 2}%` }}>
            <ActionButton
              tone={config.tone}
              skinTone={SKIN_TONES[index % SKIN_TONES.length]}
              label={t(config.labelKey)}
              icon={config.icon}
              onPress={() => onActionPress(key)}
            />
          </View>
        );
      })}
    </View>
  );
}
