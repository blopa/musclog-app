import { FoodService } from '@/database/services/FoodService';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';

import EditFoodModal from './EditFoodModal';

type FoodEditHostProps = {
  foodId: string | null;
  onClose: () => void;
};

export function FoodEditHost({ foodId, onClose }: FoodEditHostProps) {
  const { value: food } = useKeyedAsync(foodId, FoodService.getFoodById, null, {
    scope: 'FoodEditHost.loadFood',
  });

  if (!food) {
    return null;
  }

  return <EditFoodModal visible food={food} onClose={onClose} />;
}
