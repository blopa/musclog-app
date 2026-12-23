import { overrideText, productIdentity } from '@/utils/productIdentity';

describe('productIdentity', () => {
  it('reads an Open Food Facts product', () => {
    expect(
      productIdentity('openfood', {
        code: '123',
        brands: 'Brand',
        categories: 'Spreads',
        ingredients_text: 'Sugar',
        ingredients: [{ id: 'en:sugar' }],
        image_url: 'https://example.test/a.jpg',
      })
    ).toEqual({
      barcode: '123',
      brand: 'Brand',
      category: 'Spreads',
      description: 'Sugar',
      imageUrl: 'https://example.test/a.jpg',
    });
  });

  it('reads a USDA product, whose description is its name and not its details', () => {
    expect(
      productIdentity('usda', {
        gtinUpc: '456',
        brandName: 'Name',
        brandOwner: 'Owner',
        foodCategory: 'Snacks',
        dataType: 'Branded',
        description: 'OAT BAR',
        ingredients: 'Oats',
      })
    ).toEqual({
      barcode: '456',
      brand: 'Owner',
      category: 'Snacks',
      dataType: 'Branded',
      description: 'Oats',
      imageUrl: undefined,
    });
  });

  it('reads a Musclog product', () => {
    expect(productIdentity('musclog', { brand: 'Jumbo', description: 'Yoghurt' })).toEqual({
      barcode: undefined,
      brand: 'Jumbo',
      description: 'Yoghurt',
      imageUrl: undefined,
    });
  });

  it('reads a Canadian Nutrient File food', () => {
    expect(
      productIdentity('cnf', {
        source: 'cnf',
        foodCode: 2,
        groupName: 'Dairy',
        comment: 'Raw',
      })
    ).toEqual({ brand: 'Dairy', description: 'Raw' });
  });

  it('is empty without a product', () => {
    expect(productIdentity('openfood', undefined)).toEqual({});
  });
});

describe('overrideText', () => {
  it('keeps the fallback only while nothing was edited', () => {
    expect(overrideText(undefined, 'Base')).toBe('Base');
    expect(overrideText(' Mine ', 'Base')).toBe('Mine');
    expect(overrideText('  ', 'Base')).toBeUndefined();
    expect(overrideText(null, 'Base')).toBeUndefined();
  });
});
