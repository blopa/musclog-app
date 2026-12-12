import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import type { AppLockArea, NavItemKey } from '@/constants/settings';
import { useAppLock } from '@/context/AppLockContext';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useNavigationItems } from '@/hooks/useNavigationItems';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

import { IconButton } from './IconButton';
import { navigateBack, resolveScreenHeaderForm } from './screenHeaderForm';

type ScreenHeaderProps = {
  title: string;
  subtitle?: ReactNode;
  destination?: NavItemKey;
  actions?: ReactNode;
  center?: ReactNode;
  lockArea?: AppLockArea | readonly AppLockArea[];
  testID?: string;
};

export function ScreenHeader({
  title,
  subtitle: subtitleProp,
  destination,
  actions: actionsProp,
  center: centerProp,
  lockArea,
  testID,
}: ScreenHeaderProps) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const router = useRouter();
  const { rawSlots } = useNavigationItems();
  const { isLocked } = useAppLock();
  const form = resolveScreenHeaderForm(destination, rawSlots);
  const pushed = form === 'pushed';
  const lockedAreas: readonly AppLockArea[] =
    typeof lockArea === 'string' ? [lockArea] : (lockArea ?? []);
  const locked = lockedAreas.some((area) => isLocked(area));
  const backButton = plated ? (
    <PlatedBackButton onPress={() => navigateBack(router)} label={t('common.back')} />
  ) : (
    <IconButton
      icon={ArrowLeft}
      variant="ghost"
      accessibilityLabel={t('common.back')}
      onPress={() => navigateBack(router)}
      testID="screen-header-back"
    />
  );
  const subtitle = locked ? null : subtitleProp;
  const actions = locked ? null : actionsProp;
  const center = locked ? null : centerProp;

  return (
    <View
      className={`min-h-14 flex-row items-center gap-2 bg-bg-primary py-2 ${plated ? '' : 'border-b border-border-light'} ${pushed ? 'pl-2 pr-4' : 'px-4'}`}
      style={
        plated
          ? {
              borderBottomColor: theme.skin.tones?.dark.outline,
              borderBottomWidth: theme.skin.outline.regular,
            }
          : undefined
      }
      testID={testID}
    >
      {pushed ? backButton : null}
      {center ? (
        <>
          <Text accessibilityRole="header" className="absolute h-px w-px opacity-0">
            {title}
          </Text>
          <View className="min-w-0 flex-1">{center}</View>
        </>
      ) : (
        <View className="min-w-0 flex-1 py-1">
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
            className={pushed ? 'text-lg font-semibold' : 'text-2xl font-bold'}
            style={[{ color: theme.colors.text.primary }, plated ? displayFont : null]}
          >
            {title}
          </Text>
          {typeof subtitle === 'string' ? (
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
              className="mt-0.5 text-sm text-text-secondary"
            >
              {subtitle}
            </Text>
          ) : (
            subtitle
          )}
        </View>
      )}
      {actions ? <View className="flex-row items-center gap-1">{actions}</View> : null}
    </View>
  );
}

type PlatedBackButtonProps = { onPress: () => void; label: string };

function PlatedBackButton({ onPress, label }: PlatedBackButtonProps) {
  const theme = useTheme();
  const ink = theme.skin.tones?.dark.ink ?? theme.colors.text.primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={onPress}
      testID="screen-header-back"
    >
      <SkinSurface
        tone="dark"
        plate="sm"
        tier="rect"
        faceClassName="items-center justify-center"
        faceStyle={{ minWidth: 40, minHeight: 40 }}
      >
        <ArrowLeft size={theme.iconSize.md} color={ink} />
      </SkinSurface>
    </Pressable>
  );
}
