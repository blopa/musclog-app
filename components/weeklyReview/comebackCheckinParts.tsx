import { useRouter } from 'expo-router';
import { Button } from 'platework/src/components/Button';
import { ListRow } from 'platework/src/components/ListRow';
import { TextButton } from 'platework/src/components/TextButton';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { isPlated } from 'platework/src/theme/skin';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { COMEBACK_ROUTE } from '@/constants/comebackRoute';
import { useTheme } from '@/hooks/useTheme';
import {
  BARRIER_COPING_KEYS,
  BARRIER_LABEL_KEYS,
  type CopingBarrier,
} from '@/utils/comeback/comebackCopy';

const CARD_TEST_ID = 'adaptive-comeback-review';

export function CheckinCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { skin } = useTheme();

  if (isPlated(skin)) {
    return (
      <PlatedBandCard tone="primary" title={title} subtitle={subtitle} testID={CARD_TEST_ID}>
        <View className="gap-3 p-4">{children}</View>
      </PlatedBandCard>
    );
  }

  return (
    <SkinBox
      className="gap-3 rounded-card border border-border-light bg-bg-card p-4"
      testID={CARD_TEST_ID}
    >
      <Text className="text-base font-semibold text-text-primary">{title}</Text>
      <Text className="text-xs text-text-secondary">{subtitle}</Text>
      {children}
    </SkinBox>
  );
}

export function LoggedTally({
  line,
  done,
  target,
}: {
  line: string;
  done: number;
  target: number;
}) {
  const { skin } = useTheme();
  const displayFont = useDisplayFont();

  if (!isPlated(skin)) {
    return <Text className="text-lg font-semibold tabular-nums text-text-primary">{line}</Text>;
  }

  return (
    <View className="gap-3">
      <Text className="pr-1 text-2xl font-bold text-text-primary" style={displayFont}>
        {line}
      </Text>
      <View className="flex-row gap-2" aria-hidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: target }, (_, index) => (
          <View key={index} className="flex-1">
            <SkinSurface
              tone={index < done ? 'primary' : 'dark'}
              plate="none"
              outline="regular"
              tier="rect"
              faceStyle={{ height: 16 }}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

export function BarrierTitle({ label }: { label: string }) {
  const { skin } = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(skin);

  return (
    <Text
      className={`font-semibold text-text-primary ${plated ? 'pr-1 text-base' : 'text-sm'}`}
      style={plated ? displayFont : undefined}
    >
      {label}
    </Text>
  );
}

export function QuietChoice({ label, onPress }: { label: string; onPress: () => void }) {
  const { skin } = useTheme();

  return isPlated(skin) ? (
    <TextButton align="center" label={label} onPress={onPress} />
  ) : (
    <ListRow title={label} onPress={onPress} />
  );
}

export function BarrierAdvice({
  barrier,
  remedy,
  busy,
  onChange,
}: {
  barrier: CopingBarrier;
  remedy: { label: string; onPress: () => void } | null;
  busy: boolean;
  onChange: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { skin } = useTheme();
  const coping = (
    <Text className="text-sm text-text-secondary">{t(BARRIER_COPING_KEYS[barrier])}</Text>
  );

  return (
    <>
      {isPlated(skin) ? (
        <SkinBox nested tone="highlight" className="gap-1 p-3">
          <Text className="text-base font-semibold text-text-primary">
            {t(BARRIER_LABEL_KEYS[barrier])}
          </Text>
          {coping}
        </SkinBox>
      ) : (
        coping
      )}
      {remedy ? (
        <Button
          label={remedy.label}
          variant="outline"
          size="md"
          width="full"
          disabled={busy}
          onPress={remedy.onPress}
        />
      ) : null}
      <Button
        label={t('comeback.support.open')}
        variant="outline"
        size="md"
        width="full"
        onPress={() => router.push(COMEBACK_ROUTE)}
      />
      <QuietChoice label={t('comeback.support.change')} onPress={onChange} />
    </>
  );
}
