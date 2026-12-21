import { CheckCircle2, Circle, Pencil, ShoppingCart } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { Chip } from '@/components/theme/Chip';
import { HeaderMenuButton } from '@/components/theme/HeaderMenuButton';
import { IconButton } from '@/components/theme/IconButton';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { TextButton } from '@/components/theme/TextButton';
import { useTheme } from '@/hooks/useTheme';
import { formatShoppingUnit } from '@/utils/shoppingUnits';

import {
  type PrepCook,
  PrepEmpty,
  PrepNote,
  type PrepShoppingItem,
  usePrepFormat,
} from './mealPrepUi';

type ShoppingTabProps = {
  cooks: PrepCook[];
  selectedCooks: string[] | null;
  onToggleCook: (id: string) => void;
  onAllCooks: () => void;
  items: PrepShoppingItem[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onToggleItem: (item: PrepShoppingItem) => void;
  onEditItem: (item: PrepShoppingItem) => void;
  onMenu: () => void;
};

function ItemRow({
  item,
  sources,
  onToggle,
  onEdit,
}: {
  item: PrepShoppingItem;
  sources: string;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const { t, num } = usePrepFormat();
  const theme = useTheme();
  const Mark = item.checked ? CheckCircle2 : Circle;
  const unitLabel = formatShoppingUnit(item.unit, t);
  return (
    <GenericCard variant="flat">
      <View className="flex-row items-center gap-1 pr-2">
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.checked }}
          accessibilityLabel={`${item.name} · ${num(item.quantity)} ${unitLabel}`}
          onPress={onToggle}
          className="min-h-14 min-w-0 flex-1 flex-row items-center gap-3 py-3 pl-4"
        >
          <Mark
            size={theme.iconSize.lg}
            color={item.checked ? theme.colors.accent.primary : theme.colors.text.tertiary}
          />
          <View className="min-w-0 flex-1">
            <Text
              className="text-base font-medium text-text-primary"
              style={
                item.checked ? { textDecorationLine: 'line-through', opacity: 0.6 } : undefined
              }
            >
              {item.name}
            </Text>
            <Text className="text-sm text-text-secondary">
              {[`${num(item.quantity)} ${unitLabel}`, sources].filter(Boolean).join(' · ')}
            </Text>
            {item.changed ? (
              <Text className="text-sm" style={{ color: theme.colors.status.warning }}>
                {t('meals.prep.shoppingChanged')}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <IconButton
          icon={Pencil}
          variant="header"
          size="sm"
          accessibilityLabel={t('meals.prep.editItem')}
          onPress={onEdit}
        />
      </View>
    </GenericCard>
  );
}

export function ShoppingTab({
  cooks,
  selectedCooks,
  onToggleCook,
  onAllCooks,
  items,
  loading,
  failed,
  onRetry,
  onToggleItem,
  onEditItem,
  onMenu,
}: ShoppingTabProps) {
  const { t, dayLabel } = usePrepFormat();
  const nameOf = (source: string) => cooks.find((cook) => cook.id === source)?.name ?? '';
  const groups = [
    { key: 'toGet', title: t('meals.prep.toGet'), rows: items.filter((item) => !item.checked) },
    {
      key: 'have',
      title: t('meals.prep.alreadyHave'),
      rows: items.filter((item) => item.checked),
    },
  ];

  return (
    <View className="gap-5">
      {cooks.length > 1 ? (
        <View className="gap-2">
          <SectionLabel>{t('meals.prep.shoppingFor')}</SectionLabel>
          <View className="flex-row flex-wrap gap-2">
            {cooks.map((cook) => (
              <Chip
                key={cook.id}
                role="checkbox"
                label={`${cook.name} · ${dayLabel(cook.date)}`}
                selected={selectedCooks === null || selectedCooks.includes(cook.id)}
                onPress={() => onToggleCook(cook.id)}
              />
            ))}
          </View>
          {selectedCooks !== null ? (
            <TextButton label={t('meals.prep.allCooks')} onPress={onAllCooks} />
          ) : null}
        </View>
      ) : null}
      {failed ? <PrepEmpty icon={ShoppingCart} title={t('meals.prep.loadShoppingFailed')} /> : null}
      {failed ? <TextButton label={t('meals.prep.retry')} onPress={onRetry} /> : null}
      {!loading && !failed && items.length === 0 ? (
        <PrepEmpty
          icon={ShoppingCart}
          title={t('meals.prep.emptyListTitle')}
          description={t('meals.prep.emptyList')}
        />
      ) : null}
      {groups.map(({ key, title, rows }) =>
        rows.length > 0 ? (
          <View key={key} className="gap-3">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <SectionLabel>{title}</SectionLabel>
              {key === 'toGet' ? (
                <View className="shrink-0">
                  <HeaderMenuButton
                    size="sm"
                    accessibilityLabel={t('meals.prep.shoppingOptions')}
                    onPress={onMenu}
                    testID="shopping-list-menu"
                  />
                </View>
              ) : null}
            </View>
            {rows.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                sources={item.sources.map(nameOf).filter(Boolean).join(' · ')}
                onToggle={() => onToggleItem(item)}
                onEdit={() => onEditItem(item)}
              />
            ))}
          </View>
        ) : null
      )}
      {items.length > 0 ? <PrepNote>{t('meals.prep.shoppingHelp')}</PrepNote> : null}
    </View>
  );
}
