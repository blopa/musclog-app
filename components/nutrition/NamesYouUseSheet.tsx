import type { TFunction } from 'i18next';
import { Plus, X } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { FieldError } from 'platework/src/components/FieldError';
import { IconButton } from 'platework/src/components/IconButton';
import { TextInput } from 'platework/src/components/TextInput';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { DiscardChangesModal } from '@/components/modals/DiscardChangesModal';
import { useSnackbar } from '@/context/SnackbarContext';
import {
  type AddAliasResult,
  type AliasEntry,
  type AliasTarget,
  FoodAliasService,
} from '@/database/services/FoodAliasService';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { type FoodAliasesState } from '@/hooks/useFoodAliases';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { nutritionRules } from '@/utils/rules/nutrition';

const SCOPE = 'NamesYouUseSheet';

type NamesYouUseSheetProps = {
  visible: boolean;
  onClose: () => void;
  target: AliasTarget;
  aliases: FoodAliasesState;
};

const IGNORED_TEXT_KEY = {
  archivedMeal: (t: TFunction) => t('food.namesYouUse.ignoredArchivedMeal'),
  perServing: (t: TFunction) => t('food.namesYouUse.ignoredPerServing'),
} as const;

type PendingReplace = { name: string; owner: string };

type SheetForm = {
  draft: string;
  error: string | null;
  saving: boolean;
  pending: PendingReplace | null;
};

const INITIAL_FORM: SheetForm = { draft: '', error: null, saving: false, pending: null };

const startSaving = (previous: SheetForm): SheetForm => ({
  ...previous,
  saving: true,
  error: null,
});

const awaitingReplace =
  (pending: PendingReplace) =>
  (previous: SheetForm): SheetForm => ({ ...previous, saving: false, pending });

const failed =
  (error: string) =>
  (previous: SheetForm): SheetForm => ({
    ...previous,
    saving: false,
    pending: null,
    error,
  });

export function NamesYouUseSheet({ visible, onClose, target, aliases }: NamesYouUseSheetProps) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const [form, setForm] = useSubModalState<SheetForm>(visible, INITIAL_FORM);
  const isMeal = target.mealId !== undefined;
  const guard = useDiscardGuard({
    visible,
    isDirty: form.draft.trim().length > 0,
    onDiscard: onClose,
  });

  const failureMessage = (reason: Exclude<AddAliasResult, { ok: true }>['reason']): string => {
    switch (reason) {
      case 'empty':
        return t('food.namesYouUse.errorEmpty');
      case 'tooLong':
        return t('food.namesYouUse.errorTooLong', {
          count: nutritionRules.foodAliases.maxNameLength,
        });
      case 'duplicate':
        return isMeal
          ? t('food.namesYouUse.errorDuplicateMeal')
          : t('food.namesYouUse.errorDuplicateFood');
      case 'limit':
        return t('food.namesYouUse.errorLimit', { count: nutritionRules.foodAliases.maxPerTarget });
      case 'notFound':
        return t('food.namesYouUse.errorNotFound');
      case 'taken':
        return t('food.namesYouUse.errorFailed');
    }
  };

  const submit = async (name: string, options?: { replace?: boolean }) => {
    setForm(startSaving);

    try {
      const result = await FoodAliasService.add(target, name, options);

      if (result.ok) {
        setForm(INITIAL_FORM);
        aliases.refresh();

        return;
      }

      if (result.reason === 'taken') {
        setForm(awaitingReplace({ name, owner: result.current.name }));

        return;
      }

      setForm(failed(failureMessage(result.reason)));
    } catch (error) {
      handleError(error, SCOPE, { showSnackbar: false });
      setForm(failed(t('food.namesYouUse.errorFailed')));
    }
  };

  const remove = async (entry: AliasEntry) => {
    try {
      await FoodAliasService.remove(entry.id);
      aliases.refresh();
    } catch (error) {
      handleError(error, SCOPE, { showSnackbar: false });
      showSnackbar('error', t('food.namesYouUse.removeFailed'));
    }
  };

  const entries = aliases.list?.entries ?? [];
  const ignoredReason = aliases.list?.ignoredReason ?? null;
  const ignoredText = ignoredReason ? IGNORED_TEXT_KEY[ignoredReason](t) : undefined;
  const trimmed = form.draft.trim();

  return (
    <BottomPopUp title={t('food.namesYouUse.title')} visible={visible} onClose={guard.requestClose}>
      <View className="gap-4">
        <Text className="text-sm text-text-secondary">
          {isMeal ? t('food.namesYouUse.hintMeal') : t('food.namesYouUse.hintFood')}
        </Text>

        {aliases.hasError ? (
          <Text className="text-sm text-status-error">{t('food.namesYouUse.loadFailed')}</Text>
        ) : (
          entries.map((entry) => (
            <View
              key={entry.id}
              className="min-h-14 flex-row items-center gap-3 rounded-control bg-bg-tint px-4 py-2"
            >
              <View className="min-w-0 flex-1">
                <Text className="text-base font-medium text-text-primary" numberOfLines={2}>
                  {entry.name}
                </Text>
                {ignoredText ? (
                  <Text className="text-xs text-text-secondary">{ignoredText}</Text>
                ) : null}
              </View>
              <IconButton
                icon={X}
                size="sm"
                variant="ghost"
                accessibilityLabel={t('food.namesYouUse.remove', { name: entry.name })}
                onPress={() => inBackground(remove(entry), SCOPE)}
              />
            </View>
          ))
        )}

        <View testID="names-you-use-input">
          <TextInput
            label={t('food.namesYouUse.inputLabel')}
            placeholder={t('food.namesYouUse.inputPlaceholder')}
            value={form.draft}
            onChangeText={(draft) => setForm((previous) => ({ ...previous, draft, error: null }))}
            selectTextOnFocus={false}
          />
        </View>
        <FieldError message={form.error} />
        <Button
          label={t('food.namesYouUse.add')}
          icon={Plus}
          variant="secondary"
          size="sm"
          width="auto"
          disabled={trimmed.length === 0 || form.saving}
          loading={form.saving}
          testID="names-you-use-add"
          onPress={() => inBackground(submit(trimmed), SCOPE)}
        />
      </View>

      <ConfirmationModal
        visible={form.pending !== null}
        onClose={() => setForm((previous) => ({ ...previous, pending: null }))}
        onConfirm={() => submit(form.pending?.name ?? trimmed, { replace: true })}
        variant="destructive"
        title={t('food.namesYouUse.replaceTitle')}
        message={t('food.namesYouUse.replaceMessage', {
          name: form.pending?.name ?? trimmed,
          target: form.pending?.owner ?? '',
        })}
        confirmLabel={t('food.namesYouUse.replace')}
        cancelLabel={t('common.cancel')}
      />

      <DiscardChangesModal
        visible={guard.confirmationProps.visible}
        onClose={guard.confirmationProps.onClose}
        onConfirm={guard.confirmationProps.onConfirm}
      />
    </BottomPopUp>
  );
}
