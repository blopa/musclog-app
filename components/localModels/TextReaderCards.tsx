import { useTranslation } from 'react-i18next';

import { LocalModelCard } from '@/components/localModels/LocalModelCard';
import { TEXT_READER_IDS, type TextReaderId } from '@/constants/localModels';
import { useHasDownloadedReader } from '@/hooks/useHasDownloadedReader';
import { useLocalModel } from '@/hooks/useLocalModel';
import { localTextReaderStores } from '@/services/localModels/modelStore';
import { isTextReaderRequired } from '@/services/textReader';
import { isModelInstalled } from '@/utils/localModels/install';

const NO_PROJECTOR = { withProjector: false };

const NOTE_KEYS: Record<TextReaderId, string> = isTextReaderRequired
  ? { large: 'textReader.model.note.large', small: 'textReader.model.note.small' }
  : { large: 'textReader.model.note.largeUpgrade', small: 'textReader.model.note.smallUpgrade' };

function TextReaderCard({ id, allowDelete }: { id: TextReaderId; allowDelete: boolean }) {
  const { t } = useTranslation();
  const hasReader = useHasDownloadedReader();
  const model = useLocalModel(localTextReaderStores[id]);

  return (
    <LocalModelCard
      store={localTextReaderStores[id]}
      variant="reader"
      selection={NO_PROJECTOR}
      note={t(NOTE_KEYS[id])}
      replaceNotice={
        hasReader && !isModelInstalled(model) ? t('textReader.model.replaces') : undefined
      }
      allowDelete={allowDelete}
    />
  );
}

export function TextReaderCards({ allowDelete = false }: { allowDelete?: boolean }) {
  return (
    <>
      {TEXT_READER_IDS.map((id) => (
        <TextReaderCard key={id} id={id} allowDelete={allowDelete} />
      ))}
    </>
  );
}
