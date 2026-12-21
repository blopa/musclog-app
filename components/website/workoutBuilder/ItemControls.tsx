import { useTranslation } from 'react-i18next';

import { BUTTON } from './styles';

type ItemControlsProps = {
  name: string;
  first: boolean;
  last: boolean;
  onMove: (direction: -1 | 1) => void;
  onDuplicate?: () => void;
  onRemove?: () => void;
};

export function ItemControls({
  name,
  first,
  last,
  onMove,
  onDuplicate,
  onRemove,
}: ItemControlsProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'websiteToolWorkoutBuilder.item' });

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className={BUTTON}
        disabled={first}
        aria-label={t('moveUp', { name })}
        onClick={() => onMove(-1)}
      >
        ↑
      </button>
      <button
        type="button"
        className={BUTTON}
        disabled={last}
        aria-label={t('moveDown', { name })}
        onClick={() => onMove(1)}
      >
        ↓
      </button>
      {onDuplicate ? (
        <button
          type="button"
          className={BUTTON}
          aria-label={t('duplicateName', { name })}
          onClick={onDuplicate}
        >
          {t('duplicate')}
        </button>
      ) : null}
      {onRemove ? (
        <button
          type="button"
          className={BUTTON}
          aria-label={t('removeName', { name })}
          onClick={onRemove}
        >
          {t('remove')}
        </button>
      ) : null}
    </div>
  );
}
