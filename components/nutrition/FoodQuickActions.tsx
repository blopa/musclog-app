import { ListPlus } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { SkeletonControl } from 'platework/src/components/SkeletonControl';
import { SkeletonLoader } from 'platework/src/components/SkeletonLoader';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { FOOD_QUICK_ACTION_OPTIONS } from '@/components/nutrition/foodQuickActionOptions';
import { quickActionBasis } from '@/components/nutrition/quickActionBasis';
import type { FoodQuickAction } from '@/constants/settings';
import { useTheme } from '@/hooks/useTheme';

const SLOT_TONES = ['cyan', 'primary', 'yellow'] as const;

export type FoodQuickActionsProps = {
  selectedActions: readonly FoodQuickAction[];
  preview?: false;
  handlers: Partial<Record<FoodQuickAction, () => void>>;
  onMoreOptions?: (visibleActions: readonly FoodQuickAction[]) => void;
  isLoading?: boolean;
};

type FoodQuickActionsPreviewProps = Pick<FoodQuickActionsProps, 'selectedActions'> & {
  preview: true;
  handlers?: never;
  onMoreOptions?: never;
  isLoading?: never;
};

export function FoodQuickActions({
  selectedActions,
  handlers,
  onMoreOptions,
  preview = false,
  isLoading = false,
}: FoodQuickActionsProps | FoodQuickActionsPreviewProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const basis = quickActionBasis(fontScale);
  const slot = (key: string, button: ReactNode) => (
    <View key={key} style={{ flexGrow: 1, flexBasis: basis }}>
      {isLoading ? (
        <SkeletonControl sizedBy={button}>
          <SkeletonLoader
            width={theme.size['4']}
            height={theme.size['4']}
            color={theme.colors.background.ink10}
          />
          <SkeletonLoader
            width={theme.size['20']}
            height={theme.size['3']}
            color={theme.colors.background.ink10}
          />
        </SkeletonControl>
      ) : (
        button
      )}
    </View>
  );
  const renderAction = (action: FoodQuickAction, index: number) => {
    const onPress = handlers?.[action];
    if (!preview && !onPress) {
      return null;
    }

    const option = FOOD_QUICK_ACTION_OPTIONS[action];
    return slot(
      action,
      <Button
        label={t(option.buttonLabelKey ?? option.titleKey)}
        icon={option.icon}
        iconColor={index === 1 ? theme.colors.accent.primary : undefined}
        variant={index === 1 ? 'secondaryGradient' : 'secondary'}
        platedTone={SLOT_TONES[index]}
        size="sm"
        width="full"
        style={index === 2 ? { flexGrow: 1, justifyContent: 'center' } : undefined}
        presentationOnly={preview}
        onPress={onPress}
      />
    );
  };

  const firstRow = selectedActions.slice(0, 2).map(renderAction).filter(Boolean);
  const thirdAction = selectedActions[2] ? renderAction(selectedActions[2], 2) : null;

  return (
    <View className="gap-2">
      {firstRow.length ? <View className="flex-row flex-wrap gap-2">{firstRow}</View> : null}
      {thirdAction || onMoreOptions ? (
        <View className="flex-row flex-wrap gap-2">
          {thirdAction}
          {onMoreOptions
            ? slot(
                'more',
                <Button
                  label={t('food.actions.moreFoodOptions')}
                  icon={ListPlus}
                  variant="secondaryGradient"
                  platedTone="lilac"
                  size="sm"
                  width="full"
                  style={{ flexGrow: 1, justifyContent: 'center' }}
                  onPress={() =>
                    onMoreOptions(
                      selectedActions.slice(0, 3).filter((action) => handlers?.[action])
                    )
                  }
                />
              )
            : null}
        </View>
      ) : null}
    </View>
  );
}
