import type { Meta, StoryObj } from '@storybook/react-native';
import { Button } from 'platework/src/components/Button';
import { useState } from 'react';
import { fn } from 'storybook/test';

import { SAMPLE_MEAL_THUMBNAIL } from '@/.rnstorybook/fixtures/galleryPreview';
import { FavoriteMealShortcuts } from '@/components/nutrition/FavoriteMealShortcuts';
import { MealPhotoAttachments } from '@/components/nutrition/MealPhotoAttachments';
import { NamesYouUse } from '@/components/nutrition/NamesYouUse';
import { NamesYouUseSheet } from '@/components/nutrition/NamesYouUseSheet';
import { useFoodAliases } from '@/hooks/useFoodAliases';

export default { title: 'Nutrition/Live previews' } satisfies Meta;
type Story = StoryObj;
const target = { foodId: 'storybook-food-chicken' };

export const FavoriteMealShortcutsExample: Story = {
  render: (_args) => (
    <FavoriteMealShortcuts
      mealType="lunch"
      onClose={fn()}
      onFavoriteMealPress={fn()}
      onLogged={fn()}
      onFirstNutritionLog={fn()}
    />
  ),
};
function Photos() {
  // Synthetic photo, local only. Preview camera/gallery bridge must never access the user's files.
  const [photos, setPhotos] = useState<string[]>([SAMPLE_MEAL_THUMBNAIL]);
  return (
    <MealPhotoAttachments
      photos={photos}
      onAdd={(uri, limit) => setPhotos((p) => [...p, uri].slice(0, limit))}
      onRemove={(index) => setPhotos((p) => p.filter((_, i) => i !== index))}
    />
  );
}

export const MealPhotoAttachmentsExample: Story = { render: (_args) => <Photos /> };
export const NamesYouUseExample: Story = {
  render: (_args) => <NamesYouUse target={target} visible />,
};
function NamesEditor() {
  const [visible, setVisible] = useState(true);
  const aliases = useFoodAliases(target, true);
  return (
    <>
      <Button label="Manage remembered names" onPress={() => setVisible(true)} />
      <NamesYouUseSheet
        visible={visible}
        onClose={() => setVisible(false)}
        target={target}
        aliases={aliases}
      />
    </>
  );
}

export const NamesYouUseSheetExample: Story = { render: (_args) => <NamesEditor /> };
