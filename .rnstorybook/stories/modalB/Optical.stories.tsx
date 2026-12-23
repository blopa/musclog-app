import type { Meta, StoryObj } from '@storybook/react-native';
import { fn } from 'storybook/test';

import { OpticalReceiveModal } from '@/components/modals/OpticalReceiveModal';
import { OpticalSendModal } from '@/components/modals/OpticalSendModal';
import { OpticalTransferModal } from '@/components/modals/OpticalTransferModal';
import { ShareLinkImportModal } from '@/components/modals/ShareLinkImportModal';
import { ShareOpticalSendModal } from '@/components/modals/ShareOpticalSendModal';
import { OPTICAL_PAYLOAD_KIND_SHARE } from '@/utils/optical/container';
import {
  type MealShareEnvelope,
  MUSCLOG_SHARE_ENVELOPE_VERSION,
} from '@/utils/share/shareEnvelope';

import { FOOD_ID, ModalPreview } from './ModalPreview';

const meta = { title: 'Modals/Optical transfer and sharing' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const EXAMPLE_SHARE: MealShareEnvelope = {
  _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
  createdAtMs: new Date(2026, 11, 20, 12).getTime(),
  kind: 'meal',
  kindVersion: 1,
  records: {
    food_food_portions: [],
    food_portions: [],
    foods: [
      {
        calories: 130,
        carbs: 28,
        fat: 0.3,
        fiber: 0.4,
        id: 'share-food-rice',
        name: 'Rice',
        protein: 2.7,
      },
      {
        calories: 165,
        carbs: 0,
        fat: 3.6,
        fiber: 0,
        id: 'share-food-chicken',
        name: 'Chicken breast',
        protein: 31,
      },
    ],
    meal_food_portions: [],
    meal_foods: [
      {
        amount: 150,
        food_id: 'share-food-rice',
        id: 'share-meal-food-rice',
        meal_id: 'share-meal',
      },
      {
        amount: 120,
        food_id: 'share-food-chicken',
        id: 'share-meal-food-chicken',
        meal_id: 'share-meal',
      },
    ],
    meals: [{ id: 'share-meal', name: 'Chicken and rice' }],
  },
  rootId: 'share-meal',
  rootTable: 'meals',
  summary: {
    hasImage: false,
    ingredients: [
      { amount: 150, calories: 195, name: 'Rice', unit: 'g' },
      { amount: 120, calories: 198, name: 'Chicken breast', unit: 'g' },
    ],
    name: 'Chicken and rice',
    nutritionBasis: 'per_recipe',
    totals: { calories: 393, carbs: 42, fat: 4.8, fiber: 0.6, protein: 41.2 },
  },
};
const json = JSON.stringify(EXAMPLE_SHARE);

export const OpticalReceive: Story = {
  render: (_args) => (
    <ModalPreview label="optical receive (synthetic camera boundary)">
      {(close) => (
        <OpticalReceiveModal visible accept="share" onClose={close} onShareImported={fn(close)} />
      )}
    </ModalPreview>
  ),
};
export const OpticalSend: Story = {
  render: (_args) => (
    <ModalPreview label="optical send synthetic meal">
      {(close) => (
        <OpticalSendModal
          visible
          onClose={close}
          buildPayload={fn(async () => ({ json, payloadKind: OPTICAL_PAYLOAD_KIND_SHARE }))}
          copy={{
            title: 'Send synthetic meal',
            readyTitle: 'Meal ready to send',
            instructions: 'Show the sample QR to another test device.',
            buildingStep: 'Preparing example meal',
          }}
        />
      )}
    </ModalPreview>
  ),
};
export const OpticalTransfer: Story = {
  render: (_args) => (
    <ModalPreview label="optical transfer">
      {(close) => <OpticalTransferModal visible onClose={close} />}
    </ModalPreview>
  ),
};
export const ShareLinkImport: Story = {
  render: (_args) => (
    <ModalPreview label="import shared meal">
      {(close) => (
        <ShareLinkImportModal visible incoming={{ key: 1, text: json }} onClose={close} />
      )}
    </ModalPreview>
  ),
};
export const ShareOpticalSend: Story = {
  render: (_args) => (
    <ModalPreview label="share food with QR">
      {(close) => (
        <ShareOpticalSendModal
          visible
          target={{ kind: 'food', foodId: FOOD_ID, hasImage: false }}
          onClose={close}
        />
      )}
    </ModalPreview>
  ),
};
