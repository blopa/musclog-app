import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import type { DamageCopy, DamageLine } from './backupDamageCopy';

function Line({ label, count }: DamageLine) {
  return (
    <View className="flex-row items-baseline gap-4">
      <Text className="min-w-0 flex-1 text-base text-text-primary">{label}</Text>
      <Text className="shrink-0 text-base font-semibold tabular-nums text-text-primary">
        {count}
      </Text>
    </View>
  );
}

export function BackupDamageList({ lost, repaired }: Pick<DamageCopy, 'lost' | 'repaired'>) {
  const { t } = useTranslation();

  return (
    <View className="gap-4">
      {lost.length > 0 ? (
        <View className="gap-2">
          <Text className="text-sm font-semibold text-text-secondary">
            {t('settings.advancedSettings.damagedBackup.missing')}
          </Text>
          {lost.map((line) => (
            <Line key={line.label} {...line} />
          ))}
        </View>
      ) : null}
      {repaired ? <Line {...repaired} /> : null}
    </View>
  );
}
