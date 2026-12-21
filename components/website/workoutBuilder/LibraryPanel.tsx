import { type KeyboardEvent, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ToolPanel } from '@/components/website/tools/ToolFields';
import {
  catalogueSource,
  filterExercises,
  humanize,
  SEARCH_RESULT_LIMIT,
} from '@/components/website/tools/workoutBuilderModel';
import { BODY_TEXT } from '@/components/website/websiteColors';
import type { WorkoutBuilderCatalogueItem } from '@/utils/workoutBuilder/catalogue';
import {
  WORKOUT_BUILDER_LIMITS as LIMITS,
  type WorkoutBuilderExercise,
} from '@/utils/workoutBuilder/contract';

import { BUTTON, FIELD, FIELD_STYLE } from './styles';

type LibraryPanelProps = {
  exercises: readonly WorkoutBuilderCatalogueItem[];
  canAdd: boolean;
  workoutHref: string;
  onAdd: (source: Pick<WorkoutBuilderExercise, 'name' | 'slug' | 'equipment' | 'muscle'>) => void;
};

export function LibraryPanel({ exercises, canAdd, workoutHref, onAdd }: LibraryPanelProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'websiteToolWorkoutBuilder.library' });
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('');
  const [equipment, setEquipment] = useState('');
  const [customName, setCustomName] = useState('');
  const filters = useMemo(
    () => ({
      equipment: [...new Set(exercises.map((item) => item.equipment))].sort(),
      muscles: [...new Set(exercises.map((item) => item.muscleGroup))].sort(),
    }),
    [exercises]
  );
  const results = useMemo(
    () => filterExercises(exercises, { query, muscle, equipment }),
    [equipment, exercises, muscle, query]
  );

  const addCustom = () => {
    const name = customName.trim();
    if (!name || !canAdd) {
      return;
    }

    onAdd({ name });
    setCustomName('');
  };

  const addFirstResult = (event: KeyboardEvent<HTMLInputElement>) => {
    const [first] = results;
    const submitted = event.key === 'Enter' && !event.nativeEvent.isComposing;
    if (!submitted || !query.trim() || !first || !canAdd) {
      return;
    }

    event.preventDefault();
    onAdd(catalogueSource(first));
  };

  return (
    <ToolPanel title={t('title')}>
      <a
        className="mb-3 inline-block rounded-control px-2 py-2 text-sm font-semibold text-accent-bright underline lg:hidden"
        href={workoutHref}
      >
        {t('back')}
      </a>
      <label className="mb-3 grid gap-1.5 text-sm font-semibold">
        {t('find')}
        <input
          className={FIELD}
          style={FIELD_STYLE}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          onKeyDown={addFirstResult}
          placeholder={t('searchPlaceholder')}
        />
      </label>
      <p className="mb-2 hidden text-xs lg:block" style={{ color: BODY_TEXT }}>
        {t('enterHint')}
      </p>
      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <select
          aria-label={t('filterMuscle')}
          className={`${FIELD} capitalize`}
          style={FIELD_STYLE}
          value={muscle}
          onChange={(event) => setMuscle(event.currentTarget.value)}
        >
          <option value="">{t('allMuscles')}</option>
          {filters.muscles.map((name) => (
            <option value={name} key={name}>
              {humanize(name)}
            </option>
          ))}
        </select>
        <select
          aria-label={t('filterEquipment')}
          className={`${FIELD} capitalize`}
          style={FIELD_STYLE}
          value={equipment}
          onChange={(event) => setEquipment(event.currentTarget.value)}
        >
          <option value="">{t('allEquipment')}</option>
          {filters.equipment.map((name) => (
            <option value={name} key={name}>
              {humanize(name)}
            </option>
          ))}
        </select>
      </div>
      <p className="mb-2 text-xs" style={{ color: BODY_TEXT }}>
        {results.length > SEARCH_RESULT_LIMIT
          ? t('showing', { shown: SEARCH_RESULT_LIMIT, total: results.length })
          : t('found', { count: results.length })}
      </p>
      <ul className="grid max-h-80 gap-1 overflow-y-auto pe-1">
        {results.slice(0, SEARCH_RESULT_LIMIT).map((item) => (
          <li key={item.slug}>
            <button
              type="button"
              className={`${BUTTON} w-full text-left`}
              disabled={!canAdd}
              onClick={() => onAdd(catalogueSource(item))}
              aria-label={t('add', { name: item.name })}
            >
              <span className="block break-words">+ {item.name}</span>
              <span
                className="mt-0.5 block text-xs font-normal capitalize"
                style={{ color: BODY_TEXT }}
              >
                {[item.equipment, item.muscleGroup].map(humanize).join(' · ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {canAdd ? null : (
        <p className="mt-2 text-xs" style={{ color: BODY_TEXT }}>
          {t('full', { count: LIMITS.exercisesPerWorkout })}
        </p>
      )}
      <div className="mt-4 border-t border-border-light pt-3">
        <label className="grid gap-1.5 text-sm font-semibold">
          {t('customLabel')}
          <input
            className={FIELD}
            style={FIELD_STYLE}
            maxLength={LIMITS.nameLength}
            value={customName}
            onChange={(event) => setCustomName(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) {
                return;
              }

              event.preventDefault();
              addCustom();
            }}
            placeholder={t('customPlaceholder')}
          />
        </label>
        <button
          type="button"
          className={`${BUTTON} mt-2`}
          disabled={!customName.trim() || !canAdd}
          onClick={addCustom}
        >
          {t('customButton')}
        </button>
      </div>
    </ToolPanel>
  );
}
