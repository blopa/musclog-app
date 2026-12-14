import { useCallback, useEffect, useEffectEvent, useRef } from 'react';
import { AppState } from 'react-native';
import type { ZodType } from 'zod';

import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { deleteDraft, type DraftKind, readDraft, writeDraft } from '@/utils/drafts/draftStore';
import { inBackground } from '@/utils/inBackground';
import { createThrottledEmitter, type ThrottledEmitter } from '@/utils/throttledEmitter';

export const DRAFT_SAVE_INTERVAL_MS = 800;

type FormDraftOptions<T> = {
  kind: DraftKind;
  schema: ZodType<T>;
  visible: boolean;
  enabled: boolean;
  restore?: boolean;
  ready?: boolean;
  isDirty: boolean;
  data: T;
  onRestore: (data: T) => void | Promise<void>;
};

export function useFormDraft<T>({
  kind,
  schema,
  visible,
  enabled,
  restore = true,
  ready = true,
  isDirty,
  data,
  onRestore,
}: FormDraftOptions<T>) {
  const active = visible && enabled && ready;
  const [isRestored, setIsRestored] = useSubModalVisibility(visible);
  const emitter = useRef<ThrottledEmitter<string> | null>(null);
  const owns = useRef(false);
  const wasDirty = useRef(false);
  const isSaved = useRef(false);
  const serialized = JSON.stringify(data);

  const hasTyped = useEffectEvent(() => isDirty);
  const restoreDraft = useEffectEvent(async (isStale: () => boolean) => {
    const saved = await readDraft(kind, schema);
    if (saved === null || isStale() || hasTyped()) {
      return;
    }

    await onRestore(saved);
    if (!isStale()) {
      owns.current = true;
      setIsRestored(true);
    }
  });

  useEffect(() => {
    if (!active) {
      return;
    }

    owns.current = false;
    wasDirty.current = false;
    isSaved.current = false;
    const throttled = createThrottledEmitter<string>((json) => {
      inBackground(writeDraft(kind, JSON.parse(json)), 'useFormDraft.save');
    }, DRAFT_SAVE_INTERVAL_MS);
    emitter.current = throttled;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        throttled.flush();
      }
    });

    return () => {
      subscription.remove();
      throttled.flush();
      emitter.current = null;
    };
  }, [active, kind]);

  useEffect(() => {
    if (!active || !restore) {
      return;
    }

    let stale = false;
    inBackground(
      restoreDraft(() => stale),
      'useFormDraft.restore'
    );

    return () => {
      stale = true;
    };
  }, [active, restore, kind]);

  useEffect(() => {
    if (!active) {
      return;
    }

    if (isDirty) {
      if (!isSaved.current) {
        owns.current = true;
        wasDirty.current = true;
        emitter.current?.push(serialized);
      }

      return;
    }

    isSaved.current = false;
    if (wasDirty.current) {
      wasDirty.current = false;
      owns.current = false;
      emitter.current?.cancel();
      inBackground(deleteDraft(kind), 'useFormDraft.clear');
    }
  }, [active, isDirty, serialized, kind]);

  const drop = useCallback(() => {
    emitter.current?.cancel();
    wasDirty.current = false;
    if (!owns.current) {
      return Promise.resolve();
    }

    owns.current = false;

    return deleteDraft(kind);
  }, [kind]);

  const complete = useCallback(() => {
    isSaved.current = true;
    setIsRestored(false);
    inBackground(drop(), 'useFormDraft.complete');
  }, [drop, setIsRestored]);

  const startOver = useCallback(() => {
    setIsRestored(false);
    inBackground(drop(), 'useFormDraft.startOver');
  }, [drop, setIsRestored]);

  return { restored: isRestored, startOver, complete };
}
