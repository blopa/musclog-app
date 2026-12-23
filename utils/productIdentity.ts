import { isCnfProduct } from '@/utils/cnf/cnfProduct';
import {
  type ExternalFoodProductSource,
  getProductBarcodeFromSearchProduct,
} from '@/utils/externalFoodProduct';

export type ProductIdentity = {
  brand?: string;
  category?: string;
  dataType?: string;
  description?: string;
  barcode?: string;
  imageUrl?: string;
};

type IdentityFields = {
  brand?: string;
  brands?: string;
  brandOwner?: string;
  brandName?: string;
  categories?: string;
  foodCategory?: string;
  dataType?: string;
  description?: string;
  ingredients?: unknown;
  ingredients_text?: string;
  image_url?: string;
};

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

export function productIdentity(
  source: ExternalFoodProductSource,
  product: unknown
): ProductIdentity {
  if (!product || typeof product !== 'object') {
    return {};
  }

  if (isCnfProduct(product)) {
    return { brand: text(product.groupName), description: text(product.comment) };
  }

  const fields = product as IdentityFields;
  const shared = {
    barcode: text(getProductBarcodeFromSearchProduct(product)),
    imageUrl: text(fields.image_url),
  };

  if (source === 'usda') {
    return {
      ...shared,
      brand: text(fields.brandOwner) ?? text(fields.brandName),
      category: text(fields.foodCategory),
      dataType: text(fields.dataType),
      description: text(fields.ingredients),
    };
  }

  if (source === 'musclog') {
    return { ...shared, brand: text(fields.brand), description: text(fields.description) };
  }

  return {
    ...shared,
    brand: text(fields.brands),
    category: text(fields.categories),
    description: text(fields.ingredients_text),
  };
}

export function overrideText(
  value: string | null | undefined,
  fallback: string | undefined
): string | undefined {
  return value === undefined ? fallback : value?.trim() || undefined;
}
