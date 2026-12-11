import { SkipForward, Trash2 } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { Button } from '@/components/theme/Button';
import { NumericTextField } from '@/components/theme/NumericTextField';
import { TextInput } from '@/components/theme/TextInput';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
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
  const finish = async (after: () => void) => {
    if (savingRef.current || busy) {
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError(false);
    try {
      if (normalizeNote(note) !== normalizeNote(initialSetNote)) {
        await onSaveNote(note);
      }
      after();
    } catch {
      setError(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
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
    <BottomPopUp
      visible
      onClose={() => {
        if (!savingRef.current) {
          onClose();
        }
      }}
      title={title}
      subtitle={t('trainingFlow.detailsHint')}
    >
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
          label={t('trainingFlow.actions.notes')}
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
          maxLength={MAX_NOTE_LENGTH}
          editable={!busy && !saving}
        />
        {error ? (
          <Text className="text-sm text-status-error" accessibilityRole="alert">
            {t('workoutSession.notes.failed')}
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
