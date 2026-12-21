import { buildShoppingListMessage } from '@/utils/shoppingListShare';

const formatQuantity = (value: number) => new Intl.NumberFormat('de-DE').format(value);
const unitLabel = (unit: string) => (unit === 'pcs' ? 'Stk.' : unit);

describe('buildShoppingListMessage', () => {
  it('lists the items still to get under the title, one per line', () => {
    const message = buildShoppingListMessage({
      title: 'Shopping list',
      items: [
        { name: 'Penne Gorgonzola', quantity: 750, unit: 'g', checked: false },
        { name: 'Eier', quantity: 1.5, unit: 'pcs', checked: false },
      ],
      formatQuantity,
      unitLabel,
    });

    expect(message).toBe('Shopping list\n\n• Penne Gorgonzola (750 g)\n• Eier (1,5 Stk.)');
  });

  it('leaves out items that are already checked off', () => {
    const message = buildShoppingListMessage({
      title: 'Shopping list',
      items: [
        { name: 'Rice', quantity: 600, unit: 'g', checked: true },
        { name: 'Chicken', quantity: 320, unit: 'g', checked: false },
      ],
      formatQuantity,
      unitLabel,
    });

    expect(message).toBe('Shopping list\n\n• Chicken (320 g)');
  });

  it('keeps the name and quantity when a unit has no label', () => {
    const message = buildShoppingListMessage({
      title: 'Shopping list',
      items: [{ name: 'Salt', quantity: 2, unit: '', checked: false }],
      formatQuantity,
      unitLabel,
    });

    expect(message).toBe('Shopping list\n\n• Salt (2)');
  });

  it('has nothing to share when every item is checked or the list is empty', () => {
    const input = { title: 'Shopping list', formatQuantity, unitLabel };

    expect(buildShoppingListMessage({ ...input, items: [] })).toBeNull();
    expect(
      buildShoppingListMessage({
        ...input,
        items: [{ name: 'Rice', quantity: 600, unit: 'g', checked: true }],
      })
    ).toBeNull();
  });
});
