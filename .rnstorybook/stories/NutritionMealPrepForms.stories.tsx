import type { Meta, StoryObj } from '@storybook/react-native';
import { Button } from 'platework/src/components/Button';
import { useState } from 'react';

import { sampleDate, sampleDateIso, sampleMeal } from '@/.rnstorybook/fixtures/cardNutritionData';
import {
  previewBatch,
  previewBudget,
  previewCook,
  previewReservation,
  previewShoppingItems,
} from '@/.rnstorybook/fixtures/mealPrepPreviewData';
import {
  BatchForm,
  BudgetForm,
  CookForm,
  PortionForm,
  ReservationForm,
  ShoppingItemForm,
} from '@/components/nutrition/mealPrep/MealPrepForms';
import { MealPrepSuggestions } from '@/components/nutrition/mealPrep/MealPrepSuggestions';

const meta = { title: 'Nutrition/Meal preparation forms' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function FormExample({
  kind,
}: {
  kind: 'batch' | 'portion' | 'cook' | 'reservation' | 'shopping' | 'budget' | 'suggestions';
}) {
  const [visible, setVisible] = useState(false);
  const onClose = () => setVisible(false);
  const props = { onClose, onSaved: onClose };
  if (!visible) {
    return <Button label={`Open ${kind} form`} onPress={() => setVisible(true)} />;
  }

  switch (kind) {
    case 'batch':
      return <BatchForm meals={[sampleMeal]} recipe={sampleMeal} batch={previewBatch} {...props} />;
    case 'portion':
      return (
        <PortionForm
          batch={previewBatch}
          mode="log"
          initialDate={sampleDate}
          initialMealType="lunch"
          {...props}
        />
      );
    case 'cook':
      return <CookForm meals={[sampleMeal]} recipe={sampleMeal} cook={previewCook} {...props} />;
    case 'reservation':
      return (
        <ReservationForm
          batches={[previewBatch]}
          meals={[sampleMeal]}
          selectedDate={sampleDateIso}
          reservation={previewReservation}
          {...props}
        />
      );
    case 'shopping':
      return <ShoppingItemForm item={previewShoppingItems[0]} {...props} />;
    case 'budget':
      return (
        <BudgetForm
          selectedDate={sampleDateIso}
          sharesByDate={{ [sampleDateIso]: previewBudget.shares }}
          {...props}
        />
      );
    case 'suggestions':
      return (
        <MealPrepSuggestions
          initialDate={sampleDateIso}
          initialMealType="lunch"
          reservations={[previewReservation]}
          {...props}
        />
      );
  }
}

export const BatchEditor: Story = { render: (_args) => <FormExample kind="batch" /> };
export const PortionEditor: Story = { render: (_args) => <FormExample kind="portion" /> };
export const CookPlanEditor: Story = { render: (_args) => <FormExample kind="cook" /> };
export const ReservationEditor: Story = { render: (_args) => <FormExample kind="reservation" /> };
export const ShoppingItemEditor: Story = { render: (_args) => <FormExample kind="shopping" /> };
export const BudgetEditor: Story = { render: (_args) => <FormExample kind="budget" /> };
export const SuggestionPicker: Story = { render: (_args) => <FormExample kind="suggestions" /> };
