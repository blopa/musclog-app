import i18n from '@/lang/lang';

export interface ProductNameResult {
  name: string;
  found: boolean;
}

function str(val: unknown): string | undefined {
  if (typeof val === 'string' && val.trim()) {
    return val.trim();
  }

  return undefined;
}

function extractOFFName(p: Record<string, unknown>): string | undefined {
  let name = str(p.product_name);

  if (!name && p.lang != null) {
    name = str(p[`product_name_${p.lang}`]);
  }

  if (!name) {
    for (const key of Object.keys(p)) {
      if (key.startsWith('product_name_') && key !== 'product_name') {
        name = str(p[key]);
        if (name) {
          break;
        }
      }
    }
  }

  if (!name) {
    name = str(p.abbreviated_product_name);
  }

  if (!name) {
    name = str(p.generic_name);
  }

  if (!name && p.lang != null) {
    name = str(p[`generic_name_${p.lang}`]);
  }

  if (!name) {
    for (const key of Object.keys(p)) {
      if (key.startsWith('generic_name_') && key !== 'generic_name') {
        name = str(p[key]);
        if (name) {
          break;
        }
      }
    }
  }

  if (!name) {
    const brand = str(p.brands);
    if (brand) {
      const firstCategory = str((p.categories as string | undefined)?.split(',')[0]);
      name = firstCategory ? `${brand} (${firstCategory})` : brand;
    }
  }

  return name;
}

function extractUSDAName(p: Record<string, unknown>): string | undefined {
  return str(p.description);
}

function extractMusclogName(p: Record<string, unknown>): string | undefined {
  return str(p.name);
}

function extractBySource(source: string, product: Record<string, unknown>): string | undefined {
  if (source === 'usda' || source === 'foundation') {
    return extractUSDAName(product);
  }

  if (source === 'openfood') {
    return extractOFFName(product);
  }

  return extractMusclogName(product) ?? extractOFFName(product);
}

export function getProductName(data: unknown): ProductNameResult {
  const unknownResult = (): ProductNameResult => ({
    name: i18n.t('food.unknownFood'),
    found: false,
  });

  const foundResult = (name: string): ProductNameResult => ({ name, found: true });

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return unknownResult();
  }

  const d = data as Record<string, unknown>;

  if (
    d.status === 'success' &&
    d.product &&
    typeof d.product === 'object' &&
    !Array.isArray(d.product) &&
    Object.keys(d.product as object).length > 0
  ) {
    const source = typeof d.source === 'string' ? d.source : 'openfood';
    const name = extractBySource(source, d.product as Record<string, unknown>);
    return name ? foundResult(name) : unknownResult();
  }

  const rawNested = d.product;
  if (
    rawNested &&
    typeof rawNested === 'object' &&
    !Array.isArray(rawNested) &&
    Object.keys(rawNested as object).length > 0
  ) {
    const name = extractOFFName(rawNested as Record<string, unknown>);
    return name ? foundResult(name) : unknownResult();
  }

  if (Array.isArray(d.products) && d.products.length > 0) {
    return getProductName(d.products[0]);
  }

  const directName = str(d.name);
  if (directName) {
    return foundResult(directName);
  }

  if (d.fdcId != null) {
    const name = extractUSDAName(d);
    return name ? foundResult(name) : unknownResult();
  }

  if (
    d.product_name !== undefined ||
    d.code !== undefined ||
    d._id !== undefined ||
    d.nutriments !== undefined
  ) {
    const name = extractOFFName(d);
    return name ? foundResult(name) : unknownResult();
  }

  const name = extractOFFName(d);
  return name ? foundResult(name) : unknownResult();
}
