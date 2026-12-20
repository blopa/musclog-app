import { Check, CookingPot, ShoppingCart } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';

import { type PrepCook, PrepEmpty, PrepItemCard, PrepNote, usePrepFormat } from './mealPrepUi';

type CooksTabProps = {
  cooks: PrepCook[];
  onCooked: (cook: PrepCook) => void;
  onMenu: (cook: PrepCook) => void;
  onShopping: () => void;
};

export function CooksTab({ cooks, onCooked, onMenu, onShopping }: CooksTabProps) {
  const { t, dayLabel, num, servings } = usePrepFormat();
  return (
    <View className="gap-5">
      <PrepNote>{t('meals.prep.cookNotBatch')}</PrepNote>
      {cooks.length === 0 ? (
        <PrepEmpty
          icon={CookingPot}
          title={t('meals.prep.noCooks')}
          description={t('meals.prep.noCooksHelp')}
        />
      ) : (
        cooks.map((cook) => (
          <PrepItemCard
            key={cook.id}
            testID={`cook-${cook.id}`}
            icon={CookingPot}
            title={cook.name}
            subtitle={t('meals.prep.cookDescription', {
              date: dayLabel(cook.date),
              multiplier: num(cook.multiplier),
              servings: servings(cook.expectedServings),
            })}
            menuLabel={t('meals.prep.cookOptions', { name: cook.name })}
            onMenuPress={() => onMenu(cook)}
          >
            {cook.note ? <PrepNote>{cook.note}</PrepNote> : null}
            <Button
              label={t('meals.prep.markCooked')}
              icon={Check}
              size="sm"
              variant="gradientCta"
              width="full"
              onPress={() => onCooked(cook)}
            />
          </PrepItemCard>
        ))
      )}
      {cooks.length > 0 ? (
        <TextButton label={t('meals.prep.shoppingList')} icon={ShoppingCart} onPress={onShopping} />
      ) : null}
    </View>
  );
}
