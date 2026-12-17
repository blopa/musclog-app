import { NamesYouUseRow } from '@/components/nutrition/NamesYouUseRow';
import { NamesYouUseSheet } from '@/components/nutrition/NamesYouUseSheet';
import { type AliasTarget } from '@/database/services/FoodAliasService';
import { useFoodAliases } from '@/hooks/useFoodAliases';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';

type NamesYouUseProps = {
  target: AliasTarget | null;
  visible: boolean;
};

export function NamesYouUse({ target, visible }: NamesYouUseProps) {
  const aliases = useFoodAliases(target, visible);
  const [namesVisible, setNamesVisible] = useSubModalVisibility(visible);

  if (!target) {
    return null;
  }

  return (
    <>
      <NamesYouUseRow
        count={aliases.list?.entries.length ?? null}
        onEdit={() => setNamesVisible(true)}
      />
      <NamesYouUseSheet
        visible={namesVisible}
        onClose={() => setNamesVisible(false)}
        target={target}
        aliases={aliases}
      />
    </>
  );
}
