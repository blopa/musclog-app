import { useRouter } from 'expo-router';
import { BackButton } from 'platework/src/components/BackButton';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { MAX_CHROME_FONT_SCALE } from 'platework/src/theme/fontScale';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import type { AppLockArea, NavItemKey } from '@/constants/settings';
import { useAppLock } from '@/context/AppLockContext';
import { useNavigationItems } from '@/hooks/useNavigationItems';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

import { navigateBack, resolveScreenHeaderForm } from './screenHeaderForm';

type ScreenHeaderProps = {
  title: string;
  subtitle?: ReactNode;
  destination?: NavItemKey;
  actions?: ReactNode;
  center?: ReactNode;
  lockArea?: AppLockArea | readonly AppLockArea[];
  onBack?: () => void;
  testID?: string;
};

export function ScreenHeader({
  title,
  subtitle: subtitleProp,
  destination,
  actions: actionsProp,
  center: centerProp,
  lockArea,
  onBack,
  testID,
}: ScreenHeaderProps) {
  const theme = useTheme();
  const { skin } = theme;
  const plated = isPlated(skin);
  const displayFont = useDisplayFont();
  const router = useRouter();
  const { rawSlots } = useNavigationItems();
  const { isLocked } = useAppLock();
  const form = resolveScreenHeaderForm(destination, rawSlots);
  const pushed = form === 'pushed';
  const lockedAreas: readonly AppLockArea[] =
    typeof lockArea === 'string' ? [lockArea] : (lockArea ?? []);
  const locked = lockedAreas.some((area) => isLocked(area));
  const subtitle = locked ? null : subtitleProp;
  const actions = locked ? null : actionsProp;
  const center = locked ? null : centerProp;

  return (
    <View
      className={`min-h-14 flex-row items-center gap-2 bg-bg-primary py-2 ${plated ? '' : 'border-b border-border-light'} ${pushed ? 'pl-2 pr-4' : 'px-4'}`}
      style={
        plated
          ? {
              borderBottomColor: skin.tones.dark.outline,
              borderBottomWidth: skin.outline.regular,
            }
          : undefined
      }
      testID={testID}
    >
      {pushed ? (
        <BackButton onPress={onBack ?? (() => navigateBack(router))} testID="screen-header-back" />
      ) : null}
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
