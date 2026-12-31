import type { MicrosData } from '@/utils/microsData';

export type EditedFoodOverrides = {
  name?: string;
  brand?: string | null;
  barcode?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  isFavorite?: boolean;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  micros?: Partial<MicrosData>;
};
