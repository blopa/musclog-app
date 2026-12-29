import { SkipForward, Trash2 } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { NumericTextField } from 'platework/src/components/NumericTextField';
import { TextInput } from 'platework/src/components/TextInput';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import { handleError } from '@/utils/handleError';
import { MAX_NOTE_LENGTH, normalizeNote } from '@/utils/noteText';

import { type EffortDraftField, effortDraftProblems } from './setDraft';

const EFFORT_PROBLEM_KEYS = {
  rir: 'trainingFlow.invalidRir',
  rpe: 'trainingFlow.invalidRpe',
  partials: 'trainingFlow.invalidPartials',
} as const satisfies Record<EffortDraftField, string>;

export function SetDetailsSheet({
  title,
  draft,
  locale,
  editable,
  canSkip,
  busy,
  onChange,
  initialSetNote,
  onSaveNote,
  onSkip,
  onRemove,
  onClose,
}: {
  title: string;
  draft: SessionDraft;
  locale: string;
  editable: boolean;
  canSkip: boolean;
  busy: boolean;
  onChange: (patch: Partial<SessionDraft>) => void;
  initialSetNote: string;
  onSaveNote: (note: string) => Promise<void>;
  onSkip: () => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const problems = effortDraftProblems(draft, locale);
  const [note, setNote] = useState(initialSetNote);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const savingRef = useRef(false);
  const noteChanged = normalizeNote(note) !== normalizeNote(initialSetNote);
  const noteEditable = !(busy || saving);
  const finish = async (after: () => void) => {
    if (savingRef.current) {
      return;
    }

    if (!noteChanged) {
      after();
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError(false);
    try {
      await onSaveNote(note);
      after();
    } catch (saveError) {
      handleError(saveError, 'SetDetailsSheet.saveNote', { showSnackbar: false });
      setError(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const dismiss = () => {
    if (error) {
      onClose();
      return;
    }

    void finish(onClose);
  };

  const field = (key: EffortDraftField, label: string, hint?: string) => (
    <View className="min-w-24 flex-1 gap-1">
      <Text className="text-xs font-semibold text-text-secondary">{label}</Text>
      <NumericTextField
        accessibilityLabel={label}
        value={draft[key] ?? ''}
        editable={editable}
        onChangeText={(text) => onChange({ [key]: text })}
        integer={key === 'partials'}
        invalid={problems.includes(key)}
        placeholder="–"
      />
      {hint ? <Text className="text-xs text-text-tertiary">{hint}</Text> : null}
    </View>
  );
  return (
    <BottomPopUp visible onClose={dismiss} title={title} subtitle={t('trainingFlow.detailsHint')}>
      <View className="gap-5 pb-6">
        <View className="flex-row flex-wrap gap-3">
          {field('rir', t('trainingFlow.rirLabel'), t('trainingFlow.rirHint'))}
          {field('rpe', t('trainingFlow.rpe'), t('trainingFlow.rpeHint'))}
          {field('partials', t('trainingFlow.partials'))}
        </View>
        {problems.map((key) => (
          <Text key={key} className="text-sm text-status-error" accessibilityRole="alert">
            {t(EFFORT_PROBLEM_KEYS[key])}
          </Text>
        ))}
        <TextInput
          label={t('trainingFlow.setNoteLabel')}
          value={note}
          onChangeText={(text) => {
            setNote(text);
            setError(false);
          }}
          multiline
          numberOfLines={3}
          maxLength={MAX_NOTE_LENGTH}
          editable={noteEditable}
        />
        {error ? (
          <Text className="text-sm text-status-error" accessibilityRole="alert">
            {t('trainingFlow.setNoteFailed')}
          </Text>
        ) : null}
        {onRemove ? (
          <Button
            label={t('trainingFlow.removeSet')}
            icon={Trash2}
            variant="roseOutline"
            width="full"
            disabled={busy || saving}
            onPress={onRemove}
          />
        ) : null}
        {canSkip && !onRemove ? (
          <Button
            label={t('trainingFlow.skipSet')}
            icon={SkipForward}
            variant="outline"
            width="full"
            disabled={busy || saving}
            onPress={() => void finish(onSkip)}
          />
        ) : null}
        <Button
          label={t('trainingFlow.done')}
          width="full"
          disabled={busy || saving || problems.length > 0}
          onPress={() => void finish(onClose)}
        />
      </View>
    </BottomPopUp>
  );
}
