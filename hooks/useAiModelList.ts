import { useSyncExternalStore } from 'react';

import { type AiModelList, getAiModelList, subscribeAiModelList } from '@/utils/aiModelList';

export function useAiModelList(): AiModelList {
  return useSyncExternalStore(subscribeAiModelList, getAiModelList, getAiModelList);
}
