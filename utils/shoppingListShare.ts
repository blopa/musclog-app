export type ShareableShoppingItem = {
  name: string;
  quantity: number;
  unit: string;
  checked: boolean;
};

type ShoppingListMessageInput = {
  title: string;
  items: readonly ShareableShoppingItem[];
  formatQuantity: (value: number) => string;
  unitLabel: (unit: string) => string;
};

export function buildShoppingListMessage({
  title,
  items,
  formatQuantity,
  unitLabel,
}: ShoppingListMessageInput): string | null {
  const lines = items
    .filter((item) => !item.checked)
    .map((item) => {
      const amount = [formatQuantity(item.quantity), unitLabel(item.unit)]
        .filter(Boolean)
        .join(' ');

      return `• ${item.name} (${amount})`;
    });

  if (lines.length === 0) {
    return null;
  }

  return [title, '', ...lines].join('\n');
}
