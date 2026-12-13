import { useTheme } from '@/hooks/useTheme';
import { isPlated, type PlatedSkin } from '@/utils/skin';

export function usePlatedSkin(): PlatedSkin {
  const { skin } = useTheme();

  if (!isPlated(skin)) {
    throw new Error('usePlatedSkin is for components that are only drawn by a plated skin');
  }

  return skin;
}
