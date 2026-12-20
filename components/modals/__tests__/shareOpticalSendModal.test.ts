/**
 * @jest-environment jsdom
 */

import { act, render } from '@testing-library/react';
import { createElement } from 'react';

import { ShareOpticalSendModal } from '@/components/modals/ShareOpticalSendModal';
import { buildFoodSharePayload } from '@/database/share/buildFoodShare';
import { buildLoggedMealSharePayload } from '@/database/share/buildLoggedMealShare';
import { buildMealSharePayload } from '@/database/share/buildMealShare';
import { buildNutritionDaySharePayload } from '@/database/share/buildNutritionDayShare';
import { buildWorkoutSharePayload } from '@/database/share/buildWorkoutShare';
import { MusclogShareError } from '@/utils/share/shareEnvelope';

const sendProps: any[] = [];

jest.mock('@/components/modals/OpticalSendModal', () => ({
  OpticalSendModal: (props: any) => {
    sendProps.push(props);
    return null;
  },
}));

jest.mock('@/database/share/buildFoodShare', () => ({ buildFoodSharePayload: jest.fn() }));
jest.mock('@/database/share/buildMealShare', () => ({ buildMealSharePayload: jest.fn() }));
jest.mock('@/database/share/buildLoggedMealShare', () => ({
  buildLoggedMealSharePayload: jest.fn(),
}));
jest.mock('@/database/share/buildNutritionDayShare', () => ({
  buildNutritionDaySharePayload: jest.fn(),
}));
jest.mock('@/database/share/buildWorkoutShare', () => ({
  buildWorkoutSharePayload: jest.fn(),
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const mockFood = buildFoodSharePayload as jest.Mock;
const mockMeal = buildMealSharePayload as jest.Mock;
const mockLoggedMeal = buildLoggedMealSharePayload as jest.Mock;
const mockNutritionDay = buildNutritionDaySharePayload as jest.Mock;
const mockWorkout = buildWorkoutSharePayload as jest.Mock;

function renderSender(target: any) {
  render(
    createElement(ShareOpticalSendModal, { onClose: jest.fn(), target, visible: true } as any)
  );
  return latestProps();
}

function latestProps() {
  return sendProps[sendProps.length - 1];
}

describe('ShareOpticalSendModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    sendProps.length = 0;
    mockFood.mockResolvedValue({ json: '{}', photo: 'none' });
    mockMeal.mockResolvedValue({ json: '{}', photo: 'none' });
    mockLoggedMeal.mockResolvedValue({ json: '{}', photo: 'none' });
    mockNutritionDay.mockResolvedValue({ json: '{}', photo: 'none' });
    mockWorkout.mockResolvedValue({ json: '{}', photo: 'none' });
  });

  it('sends a food through the food builder and offers its photo', async () => {
    const props = renderSender({ foodId: 'food-1', hasImage: true, kind: 'food' });

    expect(props.hasPhoto).toBe(true);
    expect(props.copy.title).toBe('opticalTransfer.share.sendFoodTitle');

    await props.buildPayload({ includeImage: true });
    expect(mockFood).toHaveBeenCalledWith('food-1', { includeImage: true });
  });

  it('sends a saved meal through the meal builder', async () => {
    const props = renderSender({ hasImage: false, kind: 'meal', mealId: 'meal-1' });

    expect(props.hasPhoto).toBe(false);
    expect(props.copy.title).toBe('opticalTransfer.share.sendMealTitle');

    await props.buildPayload({ includeImage: false });
    expect(mockMeal).toHaveBeenCalledWith('meal-1', { includeImage: false });
  });

  it('sends a logged meal with no photo option at all', async () => {
    const logs = [{ id: 'log-1' }];
    const props = renderSender({ kind: 'loggedMeal', logs, name: 'Lunch, 2 Aug' });

    expect(props.hasPhoto).toBe(false);
    expect(props.copy.title).toBe('opticalTransfer.share.sendMealTitle');

    await props.buildPayload({ includeImage: true });
    expect(mockLoggedMeal).toHaveBeenCalledWith(logs, { name: 'Lunch, 2 Aug' });
  });

  it('sends a diary day through the day builder', async () => {
    const logs = [{ id: 'log-1' }];
    const props = renderSender({ dayKey: '2026-08-14', kind: 'nutritionDay', logs });

    expect(props.hasPhoto).toBe(false);
    expect(props.copy.title).toBe('opticalTransfer.share.sendDayTitle');

    await props.buildPayload({ includeImage: true });
    expect(mockNutritionDay).toHaveBeenCalledWith(logs, { dayKey: '2026-08-14' });
  });

  it('sends a workout through the workout builder with its photo flag', async () => {
    const target = { id: 'workout-1', kind: 'workout' as const };
    const props = renderSender({ hasImage: true, kind: 'workout', target });

    expect(props.hasPhoto).toBe(true);
    expect(props.copy.title).toBe('opticalTransfer.workoutShare.sendTitle');
    expect(props.copy.readyTitle).toBe('opticalTransfer.workoutShare.readyTitle');
    expect(props.copy.instructions).toBe('opticalTransfer.workoutShare.sendInstructions');

    await props.buildPayload({ includeImage: true });
    expect(mockWorkout).toHaveBeenCalledWith(target, { includeImage: true });
  });

  it('translates the builder’s typed empty-share failure', async () => {
    mockLoggedMeal.mockRejectedValue(new MusclogShareError('no-ingredients', 'raw english'));
    const props = renderSender({ kind: 'loggedMeal', logs: [], name: 'Lunch' });

    await expect(props.buildPayload({ includeImage: false })).rejects.toThrow(
      'opticalTransfer.share.noIngredients'
    );
  });

  it('lets any other builder failure through untouched', async () => {
    const failure = new Error('disk full');
    mockFood.mockRejectedValue(failure);
    const props = renderSender({ foodId: 'food-1', hasImage: true, kind: 'food' });

    await expect(props.buildPayload({ includeImage: true })).rejects.toBe(failure);
  });

  it.each([
    ['embedded', 'opticalTransfer.share.photoEmbedded'],
    ['linked', 'opticalTransfer.share.photoLinked'],
    ['unavailable', 'opticalTransfer.share.photoUnavailable'],
    ['none', undefined],
  ])('captions a %s photo', async (photo, expected) => {
    mockFood.mockResolvedValue({ json: '{}', photo });
    const props = renderSender({ foodId: 'food-1', hasImage: true, kind: 'food' });

    expect(props.photoNotice).toBeUndefined();

    await act(async () => {
      await props.buildPayload({ includeImage: true });
    });

    expect(latestProps().photoNotice).toBe(expected);
  });

  it('ignores the outcome of a build that a newer one superseded', async () => {
    let finishStale: (payload: unknown) => void = () => {};
    mockFood.mockReturnValueOnce(
      new Promise((resolve) => {
        finishStale = resolve;
      })
    );
    mockFood.mockResolvedValueOnce({ json: '{}', photo: 'linked' });

    const props = renderSender({ foodId: 'food-1', hasImage: true, kind: 'food' });
    const stale = props.buildPayload({ includeImage: true });
    await act(async () => {
      await props.buildPayload({ includeImage: false });
    });

    expect(latestProps().photoNotice).toBe('opticalTransfer.share.photoLinked');

    await act(async () => {
      finishStale({ json: '{}', photo: 'embedded' });
      await stale;
    });

    expect(latestProps().photoNotice).toBe('opticalTransfer.share.photoLinked');
  });
});
